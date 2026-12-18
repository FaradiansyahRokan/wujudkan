import { MORPH_STORIES } from "../data/studio";
import { HERO_FS, MORPH_FS, TUNNEL_FS, initPreviewRefraction, initShaderCanvas, syncCanvasSize } from "./webgl";
import { initUI } from "./ui";
import { runBrandSplash } from "./splash";
import { initBrandJourney } from "./brandJourney";
import { initProjectTransitions } from "./projectTransition";
import { initCaseDetail } from "./caseDetail";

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

export function bootStudio(): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ac = new AbortController();
  const { signal } = ac;
  const observers: IntersectionObserver[] = [];

  const stopSplash = runBrandSplash(reduced);
  const brandJourney = initBrandJourney(reduced);
  initProjectTransitions(reduced, signal);
  const caseDetail = initCaseDetail(reduced, signal);
  const isCasePage = document.documentElement.classList.contains("is-case-page");

  // 1. Smooth scroll (Locomotive / Lenis — disabled on desktop horizontal case page)
  let loco: { lenisInstance?: { scrollTo: (target: number) => void }; destroy?: () => void } | null = null;
  if (!reduced.matches && !isCasePage && typeof window.LocomotiveScroll === "function") {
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

    const DARK_SURFACE_SELECTOR = [
      "[data-dark-section]",
      ".hero-trust-stage",
      ".morph-frame",
      ".glance-card--dark",
      ".collab-card--dark",
      ".mock-window--dark",
      ".menu-card--accent",
      ".tunnel-frame",
      ".site-footer--monument",
      ".preloader",
      ".pill:not(.pill--light):not(.pill--lime)"
    ].join(", ");

    const LIGHT_OVERRIDE_SELECTOR = [
      ".pill--lime",
      ".pill--back",
      ".case-launch-btn",
      ".case-next-drawer",
      ".step-pill.is-active",
      ".service-row.is-open .service-arrow",
      ".audio-btn.is-playing",
      "dialog"
    ].join(", ");

    const syncCursorState = (el: EventTarget | null) => {
      const node = el instanceof Element ? el : null;
      const onLightOverride = Boolean(node?.closest(LIGHT_OVERRIDE_SELECTOR));
      const onDarkSurface = !onLightOverride && Boolean(node?.closest(DARK_SURFACE_SELECTOR));
      cursorEl.classList.toggle("is-on-dark", onDarkSurface);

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
    let lastScrollHit = 0;
    window.addEventListener(
      "scroll",
      () => {
        if (!curPos.initialized) return;
        const now = performance.now();
        if (now - lastScrollHit < 140) return;
        lastScrollHit = now;
        syncCursorState(document.elementFromPoint(curPos.tx, curPos.ty));
      },
      { passive: true, signal }
    );
    document.addEventListener("pointerleave", () => cursorEl.classList.remove("is-visible"), { signal });
  }

  // 3. Interactive 3D tilt & specular sheen on project and collaboration cards
  if (!reduced.matches && window.matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll<HTMLElement>("[data-tilt-card]").forEach(card => {
      const target = card.querySelector<HTMLElement>(".project-media") || card;
      card.addEventListener(
        "pointermove",
        e => {
          const r = target.getBoundingClientRect();
          const px = clamp((e.clientX - r.left) / r.width);
          const py = clamp((e.clientY - r.top) / r.height);
          target.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
          target.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
          if (target !== card) {
            target.style.setProperty("--rx", `${((0.5 - py) * 6).toFixed(2)}deg`);
            target.style.setProperty("--ry", `${((px - 0.5) * 7).toFixed(2)}deg`);
          }
        },
        { signal }
      );
      card.addEventListener(
        "pointerleave",
        () => {
          if (target !== card) {
            target.style.setProperty("--rx", "0deg");
            target.style.setProperty("--ry", "0deg");
          }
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
  let heroSizeDirty = true;
  let heroSize = { w: 1, h: 1 };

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
    if (heroSizeDirty) {
      heroSize = syncCanvasSize(heroCanvas, heroStage, 1.5);
      heroSizeDirty = false;
    }
    const { gl } = heroGL;
    gl.viewport(0, 0, heroSize.w, heroSize.h);
    gl.uniform2f(heroGL.uRes, heroSize.w, heroSize.h);
    gl.uniform1f(heroGL.uTime, reduced.matches ? 1.2 : time * 0.001);
    gl.uniform2f(heroGL.uMouse, heroPtr.x, heroPtr.y);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // 5. Scroll-driven preview and process panel
  const morphSection = document.getElementById("proses");
  const morphRunway = document.getElementById("morph-runway");
  const morphSticky = document.getElementById("morph-sticky");
  const morphSlot = document.getElementById("morph-slot");
  const morphWrap = document.getElementById("morph-frame-wrap");
  const morphFrame = document.getElementById("morph-frame");
  const morphCopy = document.getElementById("morph-copy");
  const morphPreviewButton = document.getElementById("morph-preview-button");
  const morphPreviewImage = document.querySelector<HTMLImageElement>(".morph-preview img");
  const morphPreviewCanvas = document.querySelector<HTMLCanvasElement>(".morph-preview canvas");
  let previewRefraction: ReturnType<typeof initPreviewRefraction> | undefined;
  const previewAspect = Number(morphPreviewImage?.getAttribute("width")) / Number(morphPreviewImage?.getAttribute("height")) || 1;
  const morphCanvas = document.getElementById("morph-canvas") as HTMLCanvasElement | null;
  const morphGL = morphCanvas ? initShaderCanvas(morphCanvas, MORPH_FS) : null;

  let morphVisible = false;
  let morphGeomDirty = true;
  let morphCanvasSize = { w: 1, h: 1 };
  let morphSurfaceDirty = true;
  let morphPathFlat = false;
  let morphCoversHeader = false;
  let morphGeom = {
    startX: 0,
    startY: 0,
    startW: 480,
    startH: 310,
    topMargin: 92,
    endW: 960,
    endH: 560,
    travel: 1000,
    runwayDocTop: 0
  };

  function measureMorphGeom() {
    if (!morphSticky || !morphSlot || !morphRunway || !morphSection || !morphWrap) return;
    const sy = window.scrollY;
    const stickyRect = morphSticky.getBoundingClientRect();
    const slotRect = morphSlot.getBoundingClientRect();
    const runwayRect = morphRunway.getBoundingClientRect();
    const topMargin = Math.max(82, stickyRect.height * 0.115);
    const bottomMargin = Math.max(54, stickyRect.height * 0.08);
    const endW = stickyRect.width;
    const endH = Math.max(360, stickyRect.height - topMargin - bottomMargin);
    morphGeom = {
      startX: slotRect.left - stickyRect.left,
      startY: slotRect.top - stickyRect.top,
      startW: slotRect.width,
      startH: slotRect.height,
      topMargin,
      endW,
      endH,
      travel: Math.max(1, morphRunway.offsetHeight - morphSticky.offsetHeight),
      runwayDocTop: runwayRect.top + sy
    };
    // Set final layout dimensions ONCE so scroll animation is 100% GPU transform (zero reflow!)
    morphWrap.style.width = `${endW.toFixed(1)}px`;
    morphWrap.style.height = `${endH.toFixed(1)}px`;
    morphWrap.style.transformOrigin = "top left";
    if (morphCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 0.9);
      const cw = Math.max(1, Math.round(endW * dpr));
      const ch = Math.max(1, Math.round(endH * dpr));
      morphCanvas.width = cw;
      morphCanvas.height = ch;
      morphCanvasSize = { w: cw, h: ch };
      morphSurfaceDirty = true;
    }
    morphGeomDirty = false;
  }

  function measureShowcasePose(progress: number, follow: number, velocity: number) {
    const { startX, startY, startW, startH, topMargin, endW, endH } = morphGeom;
    const right = startX + startW;
    const bottom = startY + startH;

    // Let the corner lead with a short pull. The full width opens with the falling edge.
    const pitch = smoothstep(0.022, 0.126, progress) * (1 - smoothstep(0.31, 0.44, follow));
    const pull = smoothstep(0.115, 0.315, progress);
    const opening = smoothstep(0.34, 0.494, follow);
    const rightEdge = smoothstep(0.34, 0.515, follow);
    const upperEdge = smoothstep(0.32, 0.48, follow);
    const rightDrop = smoothstep(0.365, 0.53, follow);
    const leftDrop = smoothstep(0.414, 0.565, follow);
    const spread = Math.max(0, endW - right);
    const reach = Math.min(spread * 0.38, startW * 0.20, 142) * pull;
    const lead = lerp(reach, spread, opening);
    const tension = Math.max(0, lead / Math.max(1, spread) - rightEdge);
    const lift = Math.min(44, startH * 0.15, Math.max(18, startY - 77));
    const release = smoothstep(0.345, 0.425, follow) * (1 - smoothstep(0.462, 0.567, follow));
    const crest = lerp(1.16, 0.18, smoothstep(0.325, 0.565, follow));
    const curl = Math.min(57, startH * 0.25) * release;
    const sag = Math.min(30, startH * 0.11) * tension + curl * 0.45;
    const topRightX = right + lead;
    const bottomRightX = lerp(right, endW, rightEdge) - Math.min(37, startW * 0.10) * release;
    const topRightY = lerp(startY, topMargin, opening) - lift * pitch;
    const topLeftY = lerp(startY, topMargin, upperEdge);
    const bottomRightY = lerp(bottom, topMargin + endH, rightDrop);
    const bottomLeftY = lerp(bottom, topMargin + endH, leftDrop);
    const x = lerp(startX, 0, upperEdge);
    const y = Math.min(topLeftY, topRightY);
    const width = Math.max(topRightX, bottomRightX) - x;
    const height = Math.max(bottomRightY, bottomLeftY) + release * sag + curl - y;

    return {
      x, y, width, height, sag, curl, crest, release, opening,
      refraction: Math.min(1, pitch * 0.13 + release * (0.82 + Math.max(0, velocity) * 0.18)),
      corners: [[x, topLeftY], [topRightX, topRightY], [bottomRightX, bottomRightY], [x, bottomLeftY]],
      curved: Math.max(progress, follow) > 0.022 && Math.min(progress, follow) < 0.567
    };
  }

  function buildShowcasePath(pose: ReturnType<typeof measureShowcasePose>, scaleX: number, scaleY: number): string {
    const { x, y, sag, curl, crest, release, corners } = pose;
    const point = (px: number, py: number) => `${((px - x) / scaleX).toFixed(2)} ${((py - y) / scaleY).toFixed(2)}`;
    const inset = (a: number[], b: number[]) => {
      const length = Math.hypot((b[0] - a[0]) / scaleX, (b[1] - a[1]) / scaleY);
      const fraction = Math.min(0.22, 24 / Math.max(1, length));
      return [lerp(a[0], b[0], fraction), lerp(a[1], b[1], fraction)] as const;
    };

    // Trace the traveling crest and trough with tangent-matched cubic segments.
    const path = [`M ${point(...inset(corners[0], corners[1]))}`];
    for (let index = 0; index < 4; index++) {
      const from = corners[index];
      const to = corners[(index + 1) % 4];
      const start = inset(from, to);
      const end = inset(to, from);
      const segments = index % 2 === 0 ? 8 : 4;
      const samples = Array.from({ length: segments + 1 }, (_, step) => {
        const t = step / segments;
        const across = index === 0 ? t + 0.22 : 1 - t;
        const distance = across - crest;
        const wave = Math.sin(distance * 19) * Math.exp(-distance * distance * 17);
        const edges = Math.sin(Math.PI * t);
        const horizontal = index === 1 ? -sag * 0.67 * edges : 0;
        const vertical = index === 2
          ? (sag * release + curl * wave) * edges
          : index === 0 ? curl * (0.4 + wave * 0.4) * edges : 0;
        return [
          lerp(start[0], end[0], t) + horizontal,
          lerp(start[1], end[1], index === 0 ? t ** 2.2 : t) + vertical
        ];
      });
      for (let step = 0; step < samples.length - 1; step++) {
        const a = samples[step];
        const b = samples[step + 1];
        const before = samples[Math.max(0, step - 1)];
        const after = samples[Math.min(samples.length - 1, step + 2)];
        const first = point(a[0] + (b[0] - before[0]) / 6, a[1] + (b[1] - before[1]) / 6);
        const second = point(b[0] - (after[0] - a[0]) / 6, b[1] - (after[1] - a[1]) / 6);
        path.push(`C ${first}, ${second}, ${point(b[0], b[1])}`);
      }
      path.push(`Q ${point(to[0], to[1])}, ${point(...inset(to, corners[(index + 2) % 4]))}`);
    }
    return path.join(" ") + " Z";
  }

  function projectPreview(pose: ReturnType<typeof measureShowcasePose>, scaleX: number, scaleY: number): string {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = pose.corners.map(([x, y]) => [
      (x - pose.x) / scaleX, (y - pose.y) / scaleY
    ]);
    const rightX = x1 - x2;
    const rightY = y1 - y2;
    const bottomX = x3 - x2;
    const bottomY = y3 - y2;
    const deltaX = x0 - x1 + x2 - x3;
    const deltaY = y0 - y1 + y2 - y3;
    const determinant = rightX * bottomY - bottomX * rightY;
    if (Math.abs(determinant) < 1) return "none";

    // Project the artwork onto the same four corners that define the silhouette.
    const horizontal = (deltaX * bottomY - bottomX * deltaY) / determinant;
    const vertical = (rightX * deltaY - deltaX * rightY) / determinant;
    const { endW, endH } = morphGeom;
    const matrix = [
      (x1 * (1 + horizontal) - x0) / endW, (y1 * (1 + horizontal) - y0) / endW, 0, horizontal / endW,
      (x3 * (1 + vertical) - x0) / endH, (y3 * (1 + vertical) - y0) / endH, 0, vertical / endH,
      0, 0, 1, 0, x0, y0, 0, 1
    ];
    return `matrix3d(${matrix.map(value => value.toFixed(7)).join(",")})`;
  }


  if (morphSection) {
    const obs = new IntersectionObserver(
      entries => {
        morphVisible = entries[0]?.isIntersecting ?? false;
      },
      { rootMargin: "240px" }
    );
    obs.observe(morphSection);
    observers.push(obs);
  }
  if (morphSticky && morphSlot && morphCopy) {
    const obs = new ResizeObserver(() => { morphGeomDirty = true; });
    obs.observe(morphSticky);
    obs.observe(morphSlot);
    obs.observe(morphCopy);
    signal.addEventListener("abort", () => obs.disconnect(), { once: true });
  }
  const storyTitle = document.getElementById("story-title");
  const storyDesc = document.getElementById("story-desc");
  const morphMetrics = document.getElementById("morph-metrics");
  const uiWinTitle = document.getElementById("ui-window-title");
  const stepPills = [...document.querySelectorAll<HTMLButtonElement>("[data-step-pill]")];

  let activeStory = -1;
  let manualStory: number | null = null;
  let manualStoryScroll = 0;
  let smoothMorph = 0;
  let trailingMorph = 0;
  let prevScrollY = window.scrollY;
  let scrollVel = 0;
  let focusProcess = false;

  function setStory(idx: number) {
    if (idx === activeStory) return;
    activeStory = idx;
    const st = MORPH_STORIES[idx];
    if (!st) return;
    if (storyTitle) storyTitle.textContent = st.title;
    if (storyDesc) storyDesc.textContent = st.desc;
    if (uiWinTitle) uiWinTitle.textContent = st.win;
    if (morphMetrics) {
      morphMetrics.innerHTML = st.metrics
        .map(([val, lbl]) => `<div><b>${val}</b><span>${lbl}</span></div>`)
        .join("");
    }
    stepPills.forEach((el, i) => {
      el.classList.toggle("is-active", i === idx);
      el.setAttribute("aria-pressed", String(i === idx));
    });
  }

  stepPills.forEach((pill, i) => {
    pill.addEventListener(
      "click",
      () => {
        manualStory = i;
        manualStoryScroll = window.scrollY;
        setStory(i);
      },
      { signal }
    );
  });

  morphPreviewButton?.addEventListener("click", () => {
    if (!morphRunway || reduced.matches) return;
    if (morphGeomDirty) measureMorphGeom();
    const top = morphGeom.runwayDocTop + morphGeom.travel * 0.60;
    focusProcess = true;
    if (loco?.lenisInstance) loco.lenisInstance.scrollTo(top);
    else window.scrollTo({ top, behavior: "smooth" });
  }, { signal });

  function renderMorph(dt: number) {
    if (!morphSection || !morphRunway || !morphSticky || !morphSlot || !morphFrame || !morphWrap || !morphVisible) {
      prevScrollY = window.scrollY;
      return;
    }

    if (morphGeomDirty) measureMorphGeom();

    const sy = window.scrollY;
    const dy = sy - prevScrollY;
    prevScrollY = sy;
    const rawVel = clamp(dy / (Math.max(dt, 1 / 120) * 1900), -1, 1);
    scrollVel = lerp(scrollVel, rawVel, 1 - Math.exp(-dt * 12));

    if (reduced.matches) {
      morphFrame.style.setProperty("--chart-draw", "1");
      morphFrame.style.setProperty("--morph-progress", "1");
      setStory(manualStory ?? 0);
      return;
    }

    const runwayTop = morphGeom.runwayDocTop - sy;
    const rawProgress = clamp(-runwayTop / morphGeom.travel);
    if (manualStory !== null && Math.abs(sy - manualStoryScroll) > morphGeom.travel * 0.06) {
      manualStory = null;
    }
    const delta = rawProgress - smoothMorph;
    const shapingPanel = Math.min(rawProgress, smoothMorph) < 0.60;
    const response = 1 - Math.exp(-dt * (shapingPanel ? 7.5 : 11));
    // A wheel flick can move the scroll target immediately, but the sheet follows at a bounded speed.
    const maxStep = shapingPanel ? dt * 0.92 : 1;
    smoothMorph += Math.abs(delta) < 0.001
      ? delta
      : clamp(delta * response, -maxStep, maxStep);
    const p = smoothMorph;
    trailingMorph = Math.abs(trailingMorph - p) < 0.001
      ? p
      : lerp(trailingMorph, p, 1 - Math.exp(-dt * 13));

    const copyFade = 1 - smoothstep(0.11, 0.22, p);
    const interior = smoothstep(0.535, 0.588, Math.min(p, trailingMorph));
    const previewButtonOpacity = 1 - smoothstep(0.12, 0.24, p);
    const pose = measureShowcasePose(p, trailingMorph, scrollVel);
    const stickyTop = runwayTop > 0 ? runwayTop : Math.min(0, runwayTop + morphGeom.travel);
    const panelTop = stickyTop + pose.y;
    const coversHeader = panelTop <= 58 && panelTop + pose.height >= 18 && pose.width > window.innerWidth * 0.6;
    if (coversHeader !== morphCoversHeader) {
      morphCoversHeader = coversHeader;
      themeDirty = true;
    }
    const scaleX = Math.max(0.01, pose.width / morphGeom.endW);
    const scaleY = Math.max(0.01, pose.height / morphGeom.endH);

    morphWrap.style.transform = `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, 0) scale(${scaleX.toFixed(4)}, ${scaleY.toFixed(4)})`;

    if (pose.curved) {
      morphPathFlat = false;
      const wavePath = buildShowcasePath(pose, scaleX, scaleY);
      morphFrame.style.clipPath = `path("${wavePath}")`;
      morphFrame.style.setProperty("--preview-warp", projectPreview(pose, scaleX, scaleY));
    } else if (!morphPathFlat) {
      morphPathFlat = true;
      morphFrame.style.clipPath = "";
      morphFrame.style.removeProperty("--preview-warp");
    }
    if (pose.refraction > 0.008 && previewRefraction === undefined && morphPreviewCanvas && morphPreviewImage) {
      previewRefraction = initPreviewRefraction(morphPreviewCanvas, morphPreviewImage, signal);
    }
    const refracting = pose.refraction > 0.008 && previewRefraction?.draw(
      morphGeom.endW, morphGeom.endH, pose.crest, pose.refraction
    );
    morphFrame.toggleAttribute("data-preview-refracting", Boolean(refracting));

    const ribbonEntry = smoothstep(window.innerHeight * 0.96, 0, runwayTop);
    morphSticky.style.setProperty("--ribbon-draw", ribbonEntry.toFixed(3));

    morphFrame.style.setProperty("--preview-opacity", (1 - interior).toFixed(3));
    const teaserAspect = morphGeom.startW / Math.max(1, morphGeom.startH);
    const frameAspect = lerp(teaserAspect, pose.width / pose.height, pose.opening);
    const slack = 1 + (2 * (pose.sag * pose.release + pose.curl)) / Math.min(pose.width, pose.height);
    morphFrame.style.setProperty("--preview-scale-x", (slack * Math.max(1, previewAspect / frameAspect)).toFixed(3));
    morphFrame.style.setProperty("--preview-scale-y", (slack * Math.max(1, frameAspect / previewAspect)).toFixed(3));
    morphFrame.style.setProperty("--preview-button-opacity", previewButtonOpacity.toFixed(3));
    morphFrame.style.setProperty("--preview-button-x", (1 / scaleX).toFixed(3));
    morphFrame.style.setProperty("--preview-button-y", (1 / scaleY).toFixed(3));
    if (previewButtonOpacity > 0) {
      const buttonX = (morphGeom.startX + morphGeom.startW / 2 - pose.x) / pose.width;
      const buttonY = (morphGeom.startY + morphGeom.startH / 2 - pose.y) / pose.height;
      morphFrame.style.setProperty("--preview-button-left", `${(buttonX * 100).toFixed(2)}%`);
      morphFrame.style.setProperty("--preview-button-top", `${(buttonY * 100).toFixed(2)}%`);
    }
    morphFrame.toggleAttribute("data-preview-hidden", previewButtonOpacity < 0.06);
    morphFrame.toggleAttribute("data-interior-open", interior > 0.08);
    morphFrame.style.setProperty("--interior-open", interior.toFixed(3));
    morphFrame.style.setProperty("--morph-progress", p.toFixed(3));
    morphFrame.style.setProperty("--chart-draw", smoothstep(0.28, 0.82, p).toFixed(3));

    if (morphCanvas && morphGL && morphSurfaceDirty && interior > 0) {
      const { w, h } = morphCanvasSize;
      const { gl } = morphGL;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(morphGL.uRes, w, h);
      gl.uniform1f(morphGL.uTime, 1.2);
      gl.uniform2f(morphGL.uMouse, 0, 0);
      gl.uniform1f(morphGL.uProgress, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      morphSurfaceDirty = false;
    }

    if (morphCopy) {
      morphCopy.style.opacity = copyFade.toFixed(3);
      morphCopy.style.visibility = copyFade > 0.06 ? "visible" : "hidden";
    }

    const storyIdx = manualStory !== null ? manualStory : p < 0.63 ? 0 : p < 0.82 ? 1 : 2;
    setStory(storyIdx);
    if (focusProcess && interior > 0.95) {
      focusProcess = false;
      stepPills[storyIdx]?.focus({ preventScroll: true });
    }
  }

  // 6. WebGL 3D Scroll-Driven Expanding Portal Climax
  const tunnelSection = document.getElementById("tunnel");
  const tunnelRunway = document.getElementById("tunnel-runway");
  const tunnelFrame = document.getElementById("tunnel-frame");
  const tunnelCanvas = document.getElementById("tunnel-canvas") as HTMLCanvasElement | null;
  const tunnelHeading = document.getElementById("tunnel-heading");
  const tunnelGL = tunnelCanvas ? initShaderCanvas(tunnelCanvas, TUNNEL_FS) : null;
  let tunnelVisible = false;
  let tunnelSizeDirty = true;
  let tunnelSize = { w: 1, h: 1 };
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
    const prevTunnel = smoothTunnel;
    smoothTunnel = lerp(smoothTunnel, raw, 0.12);
    if (Math.abs(smoothTunnel - prevTunnel) > 0.002) themeDirty = true;

    if (tunnelFrame) {
      const open = reduced.matches ? 1 : easeOutCubic(smoothstep(0.02, 0.36, smoothTunnel));
      tunnelFrame.style.setProperty("--t-inset-y", `${((1 - open) * 6.5).toFixed(2)}%`);
      tunnelFrame.style.setProperty("--t-inset-x", `${((1 - open) * 4.2).toFixed(2)}%`);
      tunnelFrame.style.setProperty("--t-radius", `${((1 - open) * 32).toFixed(1)}px`);
    }

    if (tunnelSizeDirty) {
      tunnelSize = syncCanvasSize(tunnelCanvas, tunnelCanvas.parentElement || tunnelSection, 0.95);
      tunnelSizeDirty = false;
    }
    const { gl } = tunnelGL;
    gl.viewport(0, 0, tunnelSize.w, tunnelSize.h);
    gl.uniform2f(tunnelGL.uRes, tunnelSize.w, tunnelSize.h);
    gl.uniform1f(tunnelGL.uTime, reduced.matches ? 0 : time * 0.001);
    gl.uniform2f(tunnelGL.uMouse, heroPtr.x, heroPtr.y);
    gl.uniform1f(tunnelGL.uProgress, reduced.matches ? 0.5 : smoothTunnel);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    if (tunnelHeading && !reduced.matches) {
      const scale = lerp(0.88, 1.04, smoothTunnel);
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

  const workSection = document.getElementById("karya");
  let workVisible = false;
  if (workSection) {
    const obs = new IntersectionObserver(
      entries => {
        workVisible = entries[0]?.isIntersecting ?? false;
      },
      { rootMargin: "200px" }
    );
    obs.observe(workSection);
    observers.push(obs);
  }

  const collabSection = document.getElementById("kolaborasi");
  let collabVisible = false;
  if (collabSection) {
    const obs = new IntersectionObserver(
      entries => {
        collabVisible = entries[0]?.isIntersecting ?? false;
      },
      { rootMargin: "200px" }
    );
    obs.observe(collabSection);
    observers.push(obs);
  }

  let lastThemeScrollY = -1;
  let themeDirty = true;
  let layoutCacheDirty = true;
  let cachedMaxScroll = 1;
  let cachedWork = { top: 0, height: 1 };
  let cachedCollab = { top: 0, height: 1 };
  let cachedDarkBands: { top: number; bottom: number; wide: boolean; dynamic: boolean; el: Element }[] = [];

  function measureLayoutCache() {
    const sy = window.scrollY;
    const vw = window.innerWidth;
    cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (workSection) {
      const wr = workSection.getBoundingClientRect();
      cachedWork = { top: wr.top + sy, height: Math.max(1, wr.height) };
    }
    if (collabSection) {
      const cr = collabSection.getBoundingClientRect();
      cachedCollab = { top: cr.top + sy, height: Math.max(1, cr.height) };
    }
    cachedDarkBands = darkSections.map(el => {
      const r = el.getBoundingClientRect();
      return {
        top: r.top + sy,
        bottom: r.bottom + sy,
        wide: r.width > vw * 0.6,
        dynamic: el === morphFrame,
        el
      };
    });
    layoutCacheDirty = false;
  }

  window.addEventListener(
    "resize",
    () => {
      heroSizeDirty = true;
      morphGeomDirty = true;
      tunnelSizeDirty = true;
      themeDirty = true;
      layoutCacheDirty = true;
    },
    { passive: true, signal }
  );

  function updateThemeAndRail() {
    const sy = window.scrollY;
    if (!themeDirty && sy === lastThemeScrollY) return;
    lastThemeScrollY = sy;
    themeDirty = false;

    if (layoutCacheDirty) measureLayoutCache();

    document.documentElement.style.setProperty("--scroll-pct", clamp(sy / cachedMaxScroll).toFixed(4));

    if (workSection && workVisible) {
      const wTop = cachedWork.top - sy;
      const wDraw = clamp((window.innerHeight * 0.95 - wTop) / (cachedWork.height * 0.85));
      workSection.style.setProperty("--work-ribbon-draw", wDraw.toFixed(3));
    }

    if (collabSection && collabVisible) {
      const cTop = cachedCollab.top - sy;
      const cDraw = clamp((window.innerHeight * 0.95 - cTop) / (cachedCollab.height * 0.78));
      collabSection.style.setProperty("--collab-ribbon-draw", cDraw.toFixed(3));
    }

    if (isCasePage) {
      document.documentElement.classList.add("is-dark");
      return;
    }

    let inDark = cachedDarkBands.some(band => {
      if (band.dynamic) {
        if (!morphVisible) return false;
        const r = band.el.getBoundingClientRect();
        return r.top <= 58 && r.bottom >= 18 && r.width > window.innerWidth * 0.6;
      }
      if (!band.wide) return false;
      const top = band.top - sy;
      const bottom = band.bottom - sy;
      return top <= 58 && bottom >= 18;
    });
    if (!inDark && tunnelFrame && tunnelVisible) {
      const tr = tunnelFrame.getBoundingClientRect();
      const open = reduced.matches ? 1 : easeOutCubic(smoothstep(0.02, 0.36, smoothTunnel));
      const visualTop = tr.top + (1 - open) * 0.065 * tr.height;
      const visualBottom = tr.bottom - (1 - open) * 0.065 * tr.height;
      if (visualTop <= 44 && visualBottom >= 18) inDark = true;
    }
    document.documentElement.classList.toggle("is-dark", inDark);
  }

  // 8. Unified 60fps+ loop (auto-pauses when browser tab is hidden)
  let rafId = 0;
  let lastTime = 0;
  function loop(time: number) {
    if (document.hidden) {
      rafId = 0;
      return;
    }
    const dt = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 1 / 60;
    lastTime = time;

    if (cursorEl && !reduced.matches && curPos.initialized) {
      const factor = 1 - Math.exp(-dt * 16);
      curPos.x = lerp(curPos.x, curPos.tx, factor);
      curPos.y = lerp(curPos.y, curPos.ty, factor);
      cursorEl.style.transform = `translate3d(${curPos.x.toFixed(2)}px, ${curPos.y.toFixed(2)}px, 0)`;
    }
    renderHero(time);
    renderMorph(dt);
    renderTunnel(time);
    caseDetail?.render(time, dt);
    updateThemeAndRail();
    brandJourney?.render(time);
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  document.addEventListener(
    "visibilitychange",
    () => {
      if (!document.hidden && !rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    },
    { signal }
  );

  return () => {
    cancelAnimationFrame(rafId);
    stopSplash();
    brandJourney?.clear();
    ac.abort();
    ui.destroy();
    observers.forEach(o => o.disconnect());
    loco?.destroy?.();
    document.documentElement.classList.remove("is-dark");
  };
}
