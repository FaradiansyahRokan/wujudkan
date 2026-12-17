import { MORPH_STORIES } from "../data/studio";
import { HERO_FS, MORPH_FS, TUNNEL_FS, initShaderCanvas, syncCanvasSize } from "./webgl";
import { initUI } from "./ui";

declare global {
  interface Window {
    LocomotiveScroll?: new (opts: Record<string, unknown>) => {
      lenisInstance?: { scrollTo: (target: number) => void };
      destroy?: () => void;
    };
  }
}

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3);

function runPreloaderOnce(reducedMotion: boolean) {
  const preloader = document.getElementById("preloader");
  if (!preloader) return;
  if (reducedMotion || sessionStorage.getItem("wujudkan_intro_done") === "1") {
    preloader.remove();
    return;
  }

  const countEl = document.getElementById("preloader-count");
  const fillEl = document.getElementById("preloader-bar-fill");
  const duration = 680;
  const start = performance.now();

  const step = (now: number) => {
    const t = clamp((now - start) / duration);
    const eased = easeOutCubic(t);
    const val = Math.round(eased * 100);
    if (countEl) countEl.textContent = String(val).padStart(2, "0");
    if (fillEl) fillEl.style.transform = `scaleX(${eased.toFixed(3)})`;
    if (t < 1) {
      requestAnimationFrame(step);
    } else {
      sessionStorage.setItem("wujudkan_intro_done", "1");
      preloader.classList.add("is-done");
      window.setTimeout(() => preloader.remove(), 650);
    }
  };
  requestAnimationFrame(step);
}

export function bootStudio(): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ac = new AbortController();
  const { signal } = ac;
  const observers: IntersectionObserver[] = [];

  runPreloaderOnce(reduced.matches);

  // 1. Smooth scroll (Locomotive / Lenis)
  let loco: { lenisInstance?: { scrollTo: (target: number) => void }; destroy?: () => void } | null = null;
  if (!reduced.matches && typeof window.LocomotiveScroll === "function") {
    loco = new window.LocomotiveScroll({
      lenisOptions: {
        smoothWheel: true,
        wheelMultiplier: 0.85,
        lerp: 0.085,
        anchors: { offset: -24 },
        stopInertiaOnNavigate: true
      }
    });
  }

  const ui = initUI(() => {
    if (loco?.lenisInstance) loco.lenisInstance.scrollTo(0);
    else window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // 2. Magnetic custom cursor (delta-time smoothed & hides native cursor)
  const cursorEl = document.getElementById("cursor");
  const cursorPill = document.getElementById("cursor-pill");
  const curPos = { tx: -100, ty: -100, x: -100, y: -100, initialized: false };

  if (cursorEl && cursorPill && !reduced.matches && window.matchMedia("(pointer: fine)").matches) {
    document.documentElement.classList.add("has-custom-cursor");

    const syncCursorState = (el: EventTarget | null) => {
      const node = el instanceof Element ? el : null;
      const labelTarget = node?.closest<HTMLElement>("[data-cursor]");
      if (labelTarget) {
        cursorEl.classList.add("is-label");
        cursorEl.classList.remove("is-hover");
        cursorPill.textContent = labelTarget.dataset.cursor ?? "";
        return;
      }
      cursorEl.classList.remove("is-label");
      cursorPill.textContent = "";
      const interactive = node?.closest("a, button, [role='button'], .step-pill");
      cursorEl.classList.toggle("is-hover", Boolean(interactive));
    };

    window.addEventListener(
      "pointermove",
      e => {
        curPos.tx = e.clientX;
        curPos.ty = e.clientY;
        if (!curPos.initialized) {
          curPos.x = e.clientX;
          curPos.y = e.clientY;
          curPos.initialized = true;
        }
        cursorEl.classList.add("is-visible");
        syncCursorState(e.target);
      },
      { signal }
    );
    window.addEventListener("pointerdown", () => cursorEl.classList.add("is-pressed"), { signal });
    window.addEventListener("pointerup", () => cursorEl.classList.remove("is-pressed"), { signal });
    window.addEventListener(
      "scroll",
      () => {
        if (curPos.initialized) {
          syncCursorState(document.elementFromPoint(curPos.tx, curPos.ty));
        }
      },
      { passive: true, signal }
    );
    document.addEventListener("pointerleave", () => cursorEl.classList.remove("is-visible"), { signal });
  }

  // 3. Interactive 3D tilt & specular sheen on project cards
  if (!reduced.matches && window.matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll<HTMLElement>("[data-tilt-card]").forEach(card => {
      const media = card.querySelector<HTMLElement>(".project-media");
      if (!media) return;
      card.addEventListener(
        "pointermove",
        e => {
          const r = media.getBoundingClientRect();
          const px = clamp((e.clientX - r.left) / r.width);
          const py = clamp((e.clientY - r.top) / r.height);
          media.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
          media.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
          media.style.setProperty("--rx", `${((0.5 - py) * 6).toFixed(2)}deg`);
          media.style.setProperty("--ry", `${((px - 0.5) * 7).toFixed(2)}deg`);
        },
        { signal }
      );
      card.addEventListener(
        "pointerleave",
        () => {
          media.style.setProperty("--rx", "0deg");
          media.style.setProperty("--ry", "0deg");
        },
        { signal }
      );
    });
  }

  // 4. Hero WebGL 3D Sculpture
  const heroStage = document.getElementById("hero-stage");
  const heroCanvas = document.getElementById("hero-canvas") as HTMLCanvasElement | null;
  const heroGL = heroCanvas ? initShaderCanvas(heroCanvas, HERO_FS) : null;
  const heroPtr = { tx: 0, ty: 0, x: 0, y: 0 };
  let heroVisible = true;

  if (heroStage) {
    heroStage.addEventListener(
      "pointermove",
      e => {
        const r = heroStage.getBoundingClientRect();
        heroPtr.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
        heroPtr.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      },
      { signal }
    );
    heroStage.addEventListener(
      "pointerleave",
      () => {
        heroPtr.tx = 0;
        heroPtr.ty = 0;
      },
      { signal }
    );
    const obs = new IntersectionObserver(
      entries => {
        heroVisible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "120px" }
    );
    obs.observe(heroStage);
    observers.push(obs);
  }

  function renderHero(time: number) {
    if (!heroStage || !heroCanvas || !heroGL || !heroVisible) return;
    heroPtr.x = lerp(heroPtr.x, heroPtr.tx, 0.065);
    heroPtr.y = lerp(heroPtr.y, heroPtr.ty, 0.065);
    const { w, h } = syncCanvasSize(heroCanvas, heroStage, 1.5);
    const { gl } = heroGL;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(heroGL.uRes, w, h);
    gl.uniform1f(heroGL.uTime, reduced.matches ? 1.2 : time * 0.001);
    gl.uniform2f(heroGL.uMouse, heroPtr.x, heroPtr.y);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // 5. Organic FLIP Expanding Showcase + WebGL Fluid Shader
  const morphSection = document.getElementById("proses");
  const morphRunway = document.getElementById("morph-runway");
  const morphSticky = document.getElementById("morph-sticky");
  const morphSlot = document.getElementById("morph-slot");
  const morphFrame = document.getElementById("morph-frame");
  const morphCopy = document.getElementById("morph-copy");
  const morphRailTop = document.getElementById("morph-rail-top");
  const morphRailBottom = document.getElementById("morph-rail-bottom");
  const morphRailPhase = document.getElementById("morph-rail-phase");
  const morphCanvas = document.getElementById("morph-canvas") as HTMLCanvasElement | null;
  const morphUiCard = document.getElementById("morph-ui-card");
  const morphGL = morphCanvas ? initShaderCanvas(morphCanvas, MORPH_FS) : null;

  const morphPtr = { x: 0, y: 0 };
  let morphVisible = true;

  if (morphFrame) {
    morphFrame.addEventListener(
      "pointermove",
      e => {
        const r = morphFrame.getBoundingClientRect();
        morphPtr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
        morphPtr.y = ((e.clientY - r.top) / r.height) * 2 - 1;
        morphUiCard?.style.setProperty("--tilt-x", (-morphPtr.y * 5.5).toFixed(2) + "deg");
        morphUiCard?.style.setProperty("--tilt-y", (morphPtr.x * 6.5).toFixed(2) + "deg");
      },
      { signal }
    );
    morphFrame.addEventListener(
      "pointerleave",
      () => {
        morphPtr.x = 0;
        morphPtr.y = 0;
        morphUiCard?.style.setProperty("--tilt-x", "0deg");
        morphUiCard?.style.setProperty("--tilt-y", "0deg");
      },
      { signal }
    );
    const obs = new IntersectionObserver(
      entries => {
        morphVisible = entries[0]?.isIntersecting ?? true;
      },
      { rootMargin: "200px" }
    );
    obs.observe(morphFrame);
    observers.push(obs);
  }

  const storyIndex = document.getElementById("story-index");
  const storyTitle = document.getElementById("story-title");
  const storyDesc = document.getElementById("story-desc");
  const morphStatus = document.getElementById("morph-status-text");
  const uiWinTitle = document.getElementById("ui-window-title");
  const stepPills = [...document.querySelectorAll<HTMLButtonElement>("[data-step-pill]")];

  let activeStory = -1;
  let manualStory: number | null = null;
  let smoothMorph = 0;

  function setStory(idx: number) {
    if (idx === activeStory) return;
    activeStory = idx;
    const st = MORPH_STORIES[idx];
    if (!st) return;
    if (morphRailPhase) morphRailPhase.textContent = st.rail;
    if (storyIndex) storyIndex.textContent = st.index;
    if (storyTitle) storyTitle.textContent = st.title;
    if (storyDesc) storyDesc.textContent = st.desc;
    if (morphStatus) morphStatus.textContent = st.status;
    if (uiWinTitle) uiWinTitle.textContent = st.win;
    stepPills.forEach((el, i) => el.classList.toggle("is-active", i === idx));
  }

  stepPills.forEach((pill, i) => {
    pill.addEventListener(
      "click",
      () => {
        manualStory = i;
        setStory(i);
      },
      { signal }
    );
  });

  function renderMorph(time: number) {
    if (!morphSection || !morphRunway || !morphSticky || !morphSlot || !morphFrame) return;

    const secRect = morphSection.getBoundingClientRect();
    const ribDraw = clamp((window.innerHeight - secRect.top) / (window.innerHeight * 1.1));
    morphSection.style.setProperty("--ribbon-draw", ribDraw.toFixed(3));

    if (morphCanvas && morphGL && morphVisible) {
      const { w, h } = syncCanvasSize(morphCanvas, morphFrame, 1.25);
      const { gl } = morphGL;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(morphGL.uRes, w, h);
      gl.uniform1f(morphGL.uTime, reduced.matches ? 1.0 : time * 0.001);
      gl.uniform2f(morphGL.uMouse, morphPtr.x, morphPtr.y);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    if (reduced.matches) {
      morphFrame.style.setProperty("--chart-draw", "1");
      morphFrame.style.setProperty("--morph-progress", "1");
      setStory(0);
      return;
    }

    const runwayRect = morphRunway.getBoundingClientRect();
    const travel = Math.max(1, morphRunway.offsetHeight - morphSticky.offsetHeight);
    const rawProgress = clamp(-runwayRect.top / travel);
    if (Math.abs(rawProgress - smoothMorph) > 0.06) manualStory = null;
    smoothMorph = lerp(smoothMorph, rawProgress, 0.12);
    const p = smoothMorph;

    const copyFade = 1 - smoothstep(0.0, 0.11, p);
    const expand = easeOutCubic(smoothstep(0.05, 0.34, p));
    const teaserOp = 1 - smoothstep(0.08, 0.2, p);
    const interior = smoothstep(0.24, 0.4, p);

    const stickyRect = morphSticky.getBoundingClientRect();
    const slotRect = morphSlot.getBoundingClientRect();

    const startX = slotRect.left - stickyRect.left;
    const startY = slotRect.top - stickyRect.top;
    const startW = slotRect.width;
    const startH = slotRect.height;

    const topMargin = Math.max(82, stickyRect.height * 0.115);
    const bottomMargin = Math.max(54, stickyRect.height * 0.08);
    const endW = stickyRect.width;
    const endH = Math.max(360, stickyRect.height - topMargin - bottomMargin);

    // 3D Peel & Weightless Floating choreography (Lusion "Our Approach" feel)
    const peel = Math.sin(Math.PI * expand);
    const outPeel = smoothstep(0.84, 1.0, p);
    const tSec = time * 0.0012;
    const floatY = Math.sin(tSec) * 6.5;
    const floatRotX = Math.cos(tSec * 0.85) * 1.35;
    const floatRotY = Math.sin(tSec * 0.7) * 1.55;

    const curX = lerp(startX, 0, expand);
    const curY = lerp(startY, topMargin, expand) + floatY - peel * 18;
    const liftZ = peel * 78 + (1 - expand) * 10;
    const rotX = peel * 14.5 - outPeel * 6.5 + floatRotX - morphPtr.y * 2.2;
    const rotY = -peel * 11.5 + floatRotY + morphPtr.x * 2.5;
    const rotZ = -peel * 2.3 + Math.sin(tSec * 0.5) * 0.35;

    morphFrame.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, ${liftZ.toFixed(1)}px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`;
    morphFrame.style.width = `${lerp(startW, endW, expand).toFixed(2)}px`;
    morphFrame.style.height = `${lerp(startH, endH, expand).toFixed(2)}px`;
    morphFrame.style.borderRadius = `${lerp(20, 26, expand).toFixed(1)}px`;
    morphFrame.style.setProperty("--peel", Math.max(peel, outPeel * 0.6).toFixed(3));
    morphFrame.style.setProperty("--peel-sweep", expand.toFixed(3));
    morphFrame.style.setProperty("--teaser-op", teaserOp.toFixed(3));
    morphFrame.style.setProperty("--interior-open", interior.toFixed(3));
    morphFrame.style.setProperty("--morph-progress", p.toFixed(3));
    morphFrame.style.setProperty("--chart-draw", smoothstep(0.28, 0.82, p).toFixed(3));

    if (morphCopy) {
      morphCopy.style.opacity = copyFade.toFixed(3);
      morphCopy.style.transform = `translate3d(${((1 - copyFade) * 40).toFixed(1)}px, 0, 0)`;
      morphCopy.style.pointerEvents = copyFade > 0.2 ? "auto" : "none";
    }

    const railOp = smoothstep(0.26, 0.42, p);
    if (morphRailTop) morphRailTop.style.opacity = railOp.toFixed(3);
    if (morphRailBottom) morphRailBottom.style.opacity = railOp.toFixed(3);

    const storyIdx = manualStory !== null ? manualStory : p < 0.52 ? 0 : p < 0.78 ? 1 : 2;
    setStory(storyIdx);
  }

  // 6. WebGL 3D Scroll-Driven Tunnel Climax
  const tunnelSection = document.getElementById("tunnel");
  const tunnelRunway = document.getElementById("tunnel-runway");
  const tunnelCanvas = document.getElementById("tunnel-canvas") as HTMLCanvasElement | null;
  const tunnelHeading = document.getElementById("tunnel-heading");
  const tunnelGL = tunnelCanvas ? initShaderCanvas(tunnelCanvas, TUNNEL_FS) : null;
  let tunnelVisible = false;
  let smoothTunnel = 0;

  if (tunnelSection) {
    const obs = new IntersectionObserver(
      entries => {
        tunnelVisible = entries[0]?.isIntersecting ?? false;
      },
      { rootMargin: "220px" }
    );
    obs.observe(tunnelSection);
    observers.push(obs);
  }

  function renderTunnel(time: number) {
    if (!tunnelSection || !tunnelRunway || !tunnelCanvas || !tunnelGL || !tunnelVisible) return;
    const rect = tunnelRunway.getBoundingClientRect();
    const travel = Math.max(1, tunnelRunway.offsetHeight - window.innerHeight);
    const raw = clamp(-rect.top / travel);
    smoothTunnel = lerp(smoothTunnel, raw, 0.12);

    const { w, h } = syncCanvasSize(tunnelCanvas, tunnelCanvas.parentElement || tunnelSection, 1.25);
    const { gl } = tunnelGL;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(tunnelGL.uRes, w, h);
    gl.uniform1f(tunnelGL.uTime, reduced.matches ? 0 : time * 0.001);
    gl.uniform2f(tunnelGL.uMouse, heroPtr.x, heroPtr.y);
    gl.uniform1f(tunnelGL.uProgress, reduced.matches ? 0.5 : smoothTunnel);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (tunnelHeading && !reduced.matches) {
      const scale = lerp(0.88, 1.06, smoothTunnel);
      tunnelHeading.style.transform = `scale(${scale.toFixed(3)})`;
    }
  }

  // 7. Scroll reveals, text scramble & dark-mode header flip
  const scrambleChars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789•/";
  function runScramble(el: HTMLElement) {
    if (reduced.matches || el.dataset.scrambled) return;
    el.dataset.scrambled = "1";
    const final = el.dataset.scramble || el.textContent || "";
    let frame = 0;
    const total = 18;
    const tick = () => {
      frame++;
      const revealed = Math.floor((frame / total) * final.length);
      let out = "";
      for (let i = 0; i < final.length; i++) {
        out +=
          final[i] === " " || final[i] === "•" || i < revealed
            ? final[i]
            : scrambleChars[Math.floor(Math.random() * scrambleChars.length)];
      }
      el.textContent = out;
      if (frame < total) requestAnimationFrame(tick);
      else el.textContent = final;
    };
    requestAnimationFrame(tick);
  }

  const revealObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          entry.target.querySelectorAll<HTMLElement>("[data-scramble]").forEach(runScramble);
          if (entry.target instanceof HTMLElement && entry.target.dataset.scramble) {
            runScramble(entry.target);
          }
        }
      });
    },
    { threshold: 0.14 }
  );
  document.querySelectorAll("[data-reveal], [data-card], [data-scramble]").forEach(el => revealObserver.observe(el));
  observers.push(revealObserver);

  const darkSections: Element[] = [...document.querySelectorAll("[data-dark-section]")];
  if (morphFrame) darkSections.push(morphFrame);
  if (heroStage) darkSections.push(heroStage);

  function updateThemeAndRail() {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    document.documentElement.style.setProperty("--scroll-pct", clamp(window.scrollY / maxScroll).toFixed(4));

    const inDark = darkSections.some(sec => {
      const r = sec.getBoundingClientRect();
      return r.top <= 58 && r.bottom >= 18 && r.width > window.innerWidth * 0.6;
    });
    document.documentElement.classList.toggle("is-dark", inDark);
  }

  // 8. Unified 60fps+ loop
  let rafId = 0;
  let lastTime = 0;
  function loop(time: number) {
    const dt = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 1 / 60;
    lastTime = time;

    if (cursorEl && !reduced.matches && curPos.initialized) {
      const factor = 1 - Math.exp(-dt * 16);
      curPos.x = lerp(curPos.x, curPos.tx, factor);
      curPos.y = lerp(curPos.y, curPos.ty, factor);
      cursorEl.style.transform = `translate3d(${curPos.x.toFixed(2)}px, ${curPos.y.toFixed(2)}px, 0)`;
    }
    renderHero(time);
    renderMorph(time);
    renderTunnel(time);
    updateThemeAndRail();
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(rafId);
    ac.abort();
    ui.destroy();
    observers.forEach(o => o.disconnect());
    loco?.destroy?.();
    document.documentElement.classList.remove("is-dark");
  };
}
