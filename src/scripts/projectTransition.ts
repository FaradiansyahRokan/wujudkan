import { navigate, type TransitionBeforePreparationEvent } from "astro:transitions/client";

type ProjectDestination = { slug: string; viewportTop: number | null };

let transitionBusy = false;
let projectOrigin: ProjectDestination | null = null;
let returnDestination: ProjectDestination | null = null;
let arrivingInCase = false;

const easing = "cubic-bezier(0.65, 0.02, 0.22, 1)";
const duration = 680;
const stageElement = () => document.getElementById("project-transition-stage");
const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

function play(element: HTMLElement, frames: Keyframe[], ms: number, curve = easing, direction: PlaybackDirection = "normal") {
  return element.animate(frames, { duration: ms, easing: curve, direction, fill: "both" }).finished.catch(() => {});
}

function openStage(stage: HTMLElement, background: string) {
  stage.replaceChildren();
  stage.style.setProperty("--pt-bg", background);
  stage.classList.add("is-entering");
}

function closeStage(stage: HTMLElement) {
  stage.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  stage.className = "project-transition-stage";
  stage.replaceChildren();
  stage.style.removeProperty("--pt-bg");
  transitionBusy = false;
  arrivingInCase = false;
  returnDestination = null;
}

function addWash(stage: HTMLElement) {
  const wash = document.createElement("div");
  wash.className = "pt-wash";
  stage.append(wash);
  return wash;
}

function flightSheetPath(w: number, h: number, bend: number, lean: number, phase = 0.5): string {
  const r = Math.min(22, w * 0.06, h * 0.06);
  const padY = Math.min(42, h * 0.14) * bend;
  const padX = Math.min(28, w * 0.08) * bend;
  const topL = padY * (lean > 0 ? 1.1 : 0.45);
  const topR = padY * (lean < 0 ? 1.1 : 0.45);
  const botR = h - padY * (lean < 0 ? 0.5 : 1.1);
  const botL = h - padY * (lean > 0 ? 0.5 : 1.1);
  const corners = [
    [0, topL],
    [w, topR],
    [w, botR],
    [0, botL]
  ];
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const f = (n: number) => n.toFixed(1);
  const pt = (x: number, y: number) => `${f(x)} ${f(y)}`;
  const inset = (a: number[], b: number[]) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const frac = Math.min(0.2, r / Math.max(1, len));
    return [mix(a[0], b[0], frac), mix(a[1], b[1], frac)] as const;
  };

  const waveAmp = Math.min(34, h * 0.12) * bend;
  const crest = 1.0 - phase * 0.85;
  const path = [`M ${pt(...inset(corners[0], corners[1]))}`];
  for (let edge = 0; edge < 4; edge++) {
    const from = corners[edge];
    const to = corners[(edge + 1) % 4];
    const start = inset(from, to);
    const end = inset(to, from);
    const segs = edge % 2 === 0 ? 4 : 2;
    const samples = Array.from({ length: segs + 1 }, (_, step) => {
      const t = step / segs;
      const env = Math.sin(Math.PI * t);
      const across = edge === 0 ? t : edge === 2 ? 1 - t : t;
      const dist = across - crest;
      const wave = Math.sin(dist * 11) * Math.exp(-dist * dist * 6);
      const hx = edge === 1 ? padX * lean * env : edge === 3 ? -padX * lean * 0.75 * env : 0;
      const vy = edge === 0
        ? (-padY * 0.7 + waveAmp * wave) * env
        : edge === 2
          ? (padY * 0.72 + waveAmp * wave) * env
          : 0;
      return [mix(start[0], end[0], t) + hx, mix(start[1], end[1], t) + vy];
    });
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      const prev = samples[Math.max(0, i - 1)];
      const next = samples[Math.min(samples.length - 1, i + 2)];
      const c1 = pt(a[0] + (b[0] - prev[0]) / 6, a[1] + (b[1] - prev[1]) / 6);
      const c2 = pt(b[0] - (next[0] - a[0]) / 6, b[1] - (next[1] - a[1]) / 6);
      path.push(`C ${c1}, ${c2}, ${pt(b[0], b[1])}`);
    }
    path.push(`Q ${pt(to[0], to[1])}, ${pt(...inset(to, corners[(edge + 2) % 4]))}`);
  }
  return path.join(" ") + " Z";
}

function addProjectFlight(stage: HTMLElement, media: HTMLElement, accent: string) {
  const rect = media.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  const flight = document.createElement("div");
  flight.className = "pt-flight";
  Object.assign(flight.style, {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`
  });
  flight.style.setProperty("--pt-accent", accent);

  const stack = document.createElement("div");
  stack.className = "pt-stack";
  stack.append(...["far", "near"].map(depth => {
    const sheet = document.createElement("div");
    sheet.className = `pt-sheet pt-sheet--${depth}`;
    return sheet;
  }));

  const face = media.cloneNode(true) as HTMLElement;
  face.classList.add("pt-face");
  face.style.clipPath = "";
  face.querySelector(".project-sheen")?.remove();
  face.querySelectorAll("[data-morph-slot]").forEach(slot => {
    slot.removeAttribute("data-morph-slot");
    slot.classList.remove("morph-slot", "morph-slot--layer", "is-hollow", "is-filled");
  });
  const sourceImages = media.querySelectorAll("img");
  face.querySelectorAll("img").forEach((img, index) => {
    img.removeAttribute("srcset");
    img.src = sourceImages[index].currentSrc || sourceImages[index].src;
    img.loading = "eager";
  });
  const sheen = document.createElement("div");
  sheen.className = "pt-wave-sheen";
  face.append(sheen);
  stack.append(face);
  flight.append(stack);
  stage.append(flight);

  const scale = Math.max(window.innerWidth / rect.width, window.innerHeight / rect.height) * 1.13;
  const x = (window.innerWidth - rect.width * scale) / 2 - rect.left;
  const y = (window.innerHeight - rect.height * scale) / 2 - rect.top;
  const lean = rect.left + rect.width / 2 < window.innerWidth / 2 ? 1 : -1;
  const move = [
    { transform: "translate3d(0, 0, 0) scale(1)" },
    { transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})` }
  ];
  const depth = [
    { transform: "rotateX(0deg) rotateY(0deg)" },
    { transform: `rotateX(14deg) rotateY(${lean * -18}deg)`, offset: 0.44 },
    { transform: "rotateX(0deg) rotateY(0deg)" }
  ];
  const flatPath = `path("${flightSheetPath(rect.width, rect.height, 0, lean, 0)}")`;
  const wavePathA = `path("${flightSheetPath(rect.width, rect.height, 1, lean, 0.3)}")`;
  const wavePathB = `path("${flightSheetPath(rect.width, rect.height, 0.85, lean, 0.72)}")`;
  const curve = [
    { clipPath: flatPath },
    { clipPath: wavePathA, offset: 0.34 },
    { clipPath: wavePathB, offset: 0.68 },
    { clipPath: flatPath }
  ];
  return { flight, stack, face, sheen, move, depth, curve };
}

function animateFlight(flight: NonNullable<ReturnType<typeof addProjectFlight>>, direction: PlaybackDirection) {
  return Promise.all([
    play(flight.flight, flight.move, duration, easing, direction),
    play(flight.stack, flight.depth, duration, "ease-in-out", direction),
    play(flight.face, flight.curve, duration, "ease-in-out", direction),
    play(flight.sheen, [
      { opacity: 0, transform: "translate3d(-65%, 0, 0) skewX(-14deg)" },
      { opacity: 0.72, transform: "translate3d(0%, 0, 0) skewX(-10deg)", offset: 0.46 },
      { opacity: 0, transform: "translate3d(70%, 0, 0) skewX(-14deg)" }
    ], duration, "ease-in-out", direction),
    ...Array.from(flight.stack.querySelectorAll<HTMLElement>(".pt-sheet"), (sheet, index) =>
      play(sheet, [
        { transform: "translate3d(0, 0, -1px)", opacity: 0 },
        { transform: `translate3d(${(2 - index) * 12}px, ${(2 - index) * 7}px, ${(index - 2) * 32}px)`, opacity: 1, offset: 0.43 },
        { transform: "translate3d(0, 0, -1px)", opacity: 0 }
      ], duration, "ease-in-out", direction)
    )
  ]);
}

async function routeTo(href: string, stage: HTMLElement) {
  try {
    await navigate(href);
  } catch {
    window.location.assign(href);
    return;
  }
  if (window.location.href !== new URL(href, window.location.href).href && transitionBusy) {
    closeStage(stage);
  }
}

export async function runCurtainNavigation(href: string, bg: string) {
  if (transitionBusy) return;
  const stage = stageElement();
  if (!stage) return navigate(href);

  transitionBusy = true;
  arrivingInCase = true;
  openStage(stage, bg);
  await play(addWash(stage), [{ opacity: 0 }, { opacity: 1 }], 310);
  await routeTo(href, stage);
}

function prepareReturn(stage: HTMLElement, destination: ProjectDestination) {
  transitionBusy = true;
  returnDestination = destination;
  const theme = getComputedStyle(document.documentElement).getPropertyValue("--case-bg").trim();
  openStage(stage, theme || "#eff1ec");
  const track = document.getElementById("case-viewport");
  if (track) void play(track, [
    { opacity: 1, transform: "scale(1)" },
    { opacity: 0, transform: "scale(0.985)" }
  ], 300);
  return play(addWash(stage), [{ opacity: 0 }, { opacity: 1 }], 300);
}

function getReturnDestination(): ProjectDestination | null {
  const slug = document.getElementById("case-stage")?.dataset.caseSlug;
  return projectOrigin ?? (slug ? { slug, viewportTop: null } : null);
}

async function finishProjectTransition(stage: HTMLElement) {
  if (!stage.classList.contains("is-entering")) return;
  const destination = returnDestination;
  returnDestination = null;
  const wash = stage.querySelector<HTMLElement>(".pt-wash");

  if (destination) {
    const card = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-project-card]"))
      .find(item => item.dataset.projectSlug === destination.slug);
    const media = card?.querySelector<HTMLElement>(".project-media");
    const grid = document.getElementById("work-grid");
    if (card && media && grid) {
      card.classList.add("is-returning");
      grid.setAttribute("data-project-return", "");
      card.classList.add("in-view");
      const top = destination.viewportTop ?? Math.max(95, window.innerHeight * 0.15);
      window.scrollTo({ top: window.scrollY + media.getBoundingClientRect().top - top, behavior: "instant" });
      await nextFrame();
      const flight = addProjectFlight(stage, media, card.dataset.projectAccent || "#d4f86b");
      if (flight) {
        if (wash) void play(wash, [{ opacity: 1 }, { opacity: 0 }], 340);
        await animateFlight(flight, "reverse");
        card.classList.remove("is-returning");
        grid.removeAttribute("data-project-return");
        card.focus({ preventScroll: true });
        closeStage(stage);
        return;
      }
      card.classList.remove("is-returning");
      grid.removeAttribute("data-project-return");
    }
  }

  if (arrivingInCase) {
    arrivingInCase = false;
    const track = document.getElementById("case-viewport");
    if (track) void play(track, [
      { opacity: 0.45, transform: "translate3d(18px, 0, 0)" },
      { opacity: 1, transform: "translate3d(0, 0, 0)" }
    ], 510);
  }
  const flight = stage.querySelector(".pt-flight");
  flight?.remove();
  await play(stage, [{ opacity: 1 }, { opacity: 0 }], 420);
  closeStage(stage);
}

function plainClick(event: MouseEvent, reducedMotion: MediaQueryList) {
  return !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey &&
    !event.shiftKey && !event.altKey && !reducedMotion.matches;
}

export function initProjectTransitions(reducedMotion: MediaQueryList, signal: AbortSignal) {
  const stage = stageElement();
  if (!stage) return;
  if (!reducedMotion.matches) void finishProjectTransition(stage);
  else if (transitionBusy) closeStage(stage);

  const grid = document.getElementById("work-grid");
  grid?.addEventListener("click", async event => {
    if (!plainClick(event, reducedMotion)) return;
    const target = event.target;
    const card = target instanceof Element ? target.closest<HTMLAnchorElement>("[data-project-card]") : null;
    const media = card?.querySelector<HTMLElement>(".project-media");
    const slug = card?.dataset.projectSlug;
    if (!card || !media || !slug) return;

    event.preventDefault();
    if (transitionBusy) return;
    transitionBusy = true;
    arrivingInCase = true;
    projectOrigin = { slug, viewportTop: media.getBoundingClientRect().top };
    openStage(stage, card.dataset.projectBg || "#0f1613");
    const flight = addProjectFlight(stage, media, card.dataset.projectAccent || "#d4f86b");
    card.classList.add("is-clicked");
    grid.classList.add("is-transitioning-out");
    const wash = addWash(stage);
    const zoom = flight && animateFlight(flight, "normal");
    await play(wash, [
      { opacity: 0 },
      { opacity: 0, offset: 0.64 },
      { opacity: 1 }
    ], duration, "linear");
    await zoom;
    if (stage.classList.contains("is-entering")) await routeTo(card.href, stage);
    card.classList.remove("is-clicked");
    grid.classList.remove("is-transitioning-out");
  }, { signal });

  const back = document.querySelector<HTMLAnchorElement>("[data-case-back]");
  back?.addEventListener("click", async event => {
    if (!plainClick(event, reducedMotion)) return;
    const destination = getReturnDestination();
    if (!destination) return;
    event.preventDefault();
    if (transitionBusy) return;
    await prepareReturn(stage, destination);
    await routeTo(back.href, stage);
  }, { signal });

  document.addEventListener("astro:before-preparation", event => {
    const preparation = event as TransitionBeforePreparationEvent;
    if (transitionBusy) {
      preparation.signal.addEventListener("abort", () => {
        if (!stage.isConnected) return;
        closeStage(stage);
      }, { once: true });
      return;
    }
    if (reducedMotion.matches || preparation.direction !== "back" || preparation.to.pathname !== "/") return;
    const destination = getReturnDestination();
    if (!back || !destination) return;

    const depart = prepareReturn(stage, destination);
    const load = preparation.loader;
    preparation.loader = async () => {
      await Promise.all([load(), depart]);
    };
  }, { signal });

  const nextLink = document.querySelector<HTMLAnchorElement>("[data-next-link]");
  nextLink?.addEventListener("click", event => {
    if (!plainClick(event, reducedMotion)) return;
    event.preventDefault();
    void runCurtainNavigation(nextLink.href, nextLink.dataset.projectBg || "#0f1613");
  }, { signal });
}
