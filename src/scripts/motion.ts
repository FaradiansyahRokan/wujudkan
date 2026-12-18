import { MORPH_FS, TUNNEL_FS, initPreviewRefraction, initShaderCanvas, syncCanvasSize } from "./webgl";
import { initUI } from "./ui";
import { runBrandSplash } from "./splash";
import { initBrandJourney } from "./brandJourney";
import { initProjectTransitions } from "./projectTransition";
import { initCaseDetail } from "./caseDetail";
import { initHeroPanel } from "./heroPanel";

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
const processPeelScrollEnd = 0.76;
const processPeelEnd = 0.72;
const processPeelSpeed = 0.34;

export function bootStudio(): () => void {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const ac = new AbortController();
  const { signal } = ac;
  const observers: IntersectionObserver[] = [];

  const doc = document.documentElement;
  const heroTitle = document.getElementById("hero-title");
  const heroIntroTimers: number[] = [];
  let heroIntroDone = false;
  let heroIntroStarted = false;

  const clearHeroIntroTimers = () => {
    while (heroIntroTimers.length) window.clearTimeout(heroIntroTimers.pop());
  };

  const finishHeroIntro = () => {
    if (heroIntroDone) return;
    heroIntroDone = true;
    clearHeroIntroTimers();
    doc.removeAttribute("data-hero-intro");
    heroTitle?.style.removeProperty("--hero-intro-y");
    heroTitle?.style.removeProperty("--hero-intro-scale");
  };

  const measureHeroIntro = () => {
    if (!heroTitle) return;
    const naturalCenter = heroTitle.offsetTop + heroTitle.offsetHeight * 0.5;
    const introY = Math.max(0, window.innerHeight * 0.45 - naturalCenter);
    const maxScale = heroTitle.offsetWidth > 0 ? Math.min(1.12, (window.innerWidth * 0.92) / heroTitle.offsetWidth) : 1.06;
    const introScale = Math.max(1.03, Math.min(1.12, maxScale));
    heroTitle.style.setProperty("--hero-intro-y", `${introY.toFixed(1)}px`);
    heroTitle.style.setProperty("--hero-intro-scale", introScale.toFixed(3));
  };

  const startHeroIntro = () => {
    if (heroIntroStarted || heroIntroDone) return;
    heroIntroStarted = true;
    if (reduced.matches || !heroTitle || window.scrollY > 24 || !doc.hasAttribute("data-hero-intro")) {
      finishHeroIntro();
      return;
    }
    measureHeroIntro();
    const fastReveal = () => {
      if (heroIntroDone) return;
      const state = doc.getAttribute("data-hero-intro");
      if (!state || state === "reveal") return;
      clearHeroIntroTimers();
      doc.setAttribute("data-hero-intro", "reveal");
      heroIntroTimers.push(window.setTimeout(finishHeroIntro, 760));
    };
    window.addEventListener("wheel", fastReveal, { passive: true, once: true, signal });
    window.addEventListener("touchstart", fastReveal, { passive: true, once: true, signal });
    window.addEventListener("keydown", e => {
      if (e.key === "Escape" || e.key === "Tab") fastReveal();
    }, { signal });

    // Beat 1: short 3-word scannable trust statements on #eaede5
    doc.setAttribute("data-hero-intro", "preamble");
    // Beat 2: Hero headline enters large & centered
    heroIntroTimers.push(window.setTimeout(() => doc.setAttribute("data-hero-intro", "headline"), 2640));
    // Beat 3: Hero headline smoothly zooms out into its resting editorial position
    heroIntroTimers.push(window.setTimeout(() => doc.setAttribute("data-hero-intro", "settle"), 3380));
    // Beat 4: lime underline draws left -> right under "diluncurkan"
    heroIntroTimers.push(window.setTimeout(() => doc.setAttribute("data-hero-intro", "underline"), 3980));
    // Beat 5: period "." lands crisply right from the underline tip
    heroIntroTimers.push(window.setTimeout(() => doc.setAttribute("data-hero-intro", "period"), 4400));
    // Beat 6: lead statement, divider, CTA, and green-folds artwork rise smoothly into ready state
    heroIntroTimers.push(window.setTimeout(() => doc.setAttribute("data-hero-intro", "reveal"), 4640));
    // Beat 7: hand off cleanly with zero lingering intro attributes
    heroIntroTimers.push(window.setTimeout(finishHeroIntro, 5600));
  };

  if (doc.hasAttribute("data-hero-intro")) {
    if (reduced.matches || !heroTitle || window.scrollY > 24) finishHeroIntro();
    else measureHeroIntro();
  }
  signal.addEventListener("abort", finishHeroIntro, { once: true });

  const stopSplash = runBrandSplash(reduced, startHeroIntro);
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
    try {
      if (typeof cursorEl.showPopover === "function" && !cursorEl.matches(":popover-open")) {
        cursorEl.showPopover();
      }
    } catch { /* ignore if unsupported */ }

    const DARK_SURFACE_SELECTOR = [
      "[data-dark-section]",
      ".hero-artwork",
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
        cursorEl.classList.remove("is-hover", "is-text");
        cursorPill.textContent = labelTarget.dataset.cursor ?? "";
        return;
      }
      cursorEl.classList.remove("is-label");
      cursorPill.textContent = "";
      const textInput = node?.closest(
        "textarea, input:not([type='checkbox']):not([type='radio']):not([type='button']):not([type='submit']):not([type='reset']), [contenteditable='true']"
      );
      cursorEl.classList.toggle("is-text", Boolean(textInput));
      const interactive = !textInput && node?.closest("a, button, [role='button'], .step-pill");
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
  const wfSheenMain = document.getElementById("wf-sheen-main") as SVGPathElement | null;
  const wfSheenBias = document.getElementById("wf-sheen-bias") as SVGPathElement | null;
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
    syncWorkflowWires();
    morphGeomDirty = false;
  }

  function syncWorkflowWires() {
    const stage = document.getElementById("wf-stage");
    const svg = document.getElementById("wf-wires");
    if (!stage || !svg) return;
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    if (sw < 10 || sh < 10) return;

    svg.setAttribute("viewBox", `0 0 ${sw} ${sh}`);
    const nodes = new Map<string, { inX: number; outX: number; y: number }>();
    stage.querySelectorAll<HTMLElement>("[data-wf-node]").forEach(node => {
      const id = node.dataset.wfNode;
      if (!id) return;
      let left = 0;
      let top = 0;
      let cur: HTMLElement | null = node;
      while (cur && cur !== stage) {
        left += cur.offsetLeft;
        top += cur.offsetTop;
        cur = cur.offsetParent as HTMLElement | null;
      }
      nodes.set(id, {
        inX: left,
        outX: left + node.offsetWidth,
        y: top + node.offsetHeight * 0.5
      });
    });

    svg.querySelectorAll<SVGPathElement>("[data-wf-edge]").forEach(path => {
      const [fromId, toId] = (path.dataset.wfEdge || "").split(":");
      const from = nodes.get(fromId);
      const to = nodes.get(toId);
      if (!from || !to) return;
      const cx = (from.outX + to.inX) * 0.5;
      path.setAttribute(
        "d",
        `M ${from.outX.toFixed(1)} ${from.y.toFixed(1)} C ${cx.toFixed(1)} ${from.y.toFixed(1)}, ${cx.toFixed(1)} ${to.y.toFixed(1)}, ${to.inX.toFixed(1)} ${to.y.toFixed(1)}`
      );
    });
  }

  function measureShowcasePose(progress: number, follow: number, velocity: number) {
    const { startX, startY, startW, startH, topMargin, endW, endH } = morphGeom;
    const right = startX + startW;
    const bottom = startY + startH;

    // Single continuous liquid cloth-sheet unfurl from right to left (finishes at 0.45, then holds full-screen).
    const topRightXProg = smoothstep(0.025, 0.36, progress);
    const bottomRightXProg = smoothstep(0.065, 0.40, follow);
    const topRightYProg = smoothstep(0.03, 0.37, progress);
    const topLeftYProg = smoothstep(0.075, 0.395, follow);
    const leftXProg = smoothstep(0.06, 0.38, follow);
    const rightDropProg = smoothstep(0.09, 0.415, follow);
    const leftDropProg = smoothstep(0.13, 0.45, follow);

    const wavePhase = lerp(progress, follow, 0.48);
    const release = smoothstep(0.02, 0.16, progress) * (1 - smoothstep(0.30, 0.455, follow));
    const crest = lerp(1.18, -0.06, smoothstep(0.02, 0.455, wavePhase));
    const lagGap = Math.max(0, topRightXProg - bottomRightXProg);
    const curl = Math.min(64, startH * 0.27) * release;
    const sag = Math.min(32, startH * 0.12) * lagGap + curl * 0.45;

    const topRightX = lerp(right, endW, topRightXProg);
    const bottomRightX = lerp(right, endW, bottomRightXProg);
    const arcLift = Math.sin(Math.PI * topRightYProg) * Math.min(16, startH * 0.045) * release;
    const topRightY = lerp(startY, topMargin, topRightYProg) - arcLift;
    const topLeftY = lerp(startY, topMargin, topLeftYProg);
    const bottomRightY = lerp(bottom, topMargin + endH, rightDropProg);
    const bottomLeftY = lerp(bottom, topMargin + endH, leftDropProg);

    const leftX = lerp(startX, 0, leftXProg);
    const leftPad = curl * 0.25 * release;
    const topPad = curl * 0.38;
    const bottomPad = sag * 0.7 * release + curl * 0.85;
    const rightPad = curl * 0.3 * release;
    const x = leftX - leftPad;
    const y = Math.min(topLeftY, topRightY) - topPad;
    const width = Math.max(topRightX, bottomRightX) + rightPad - x;
    const height = Math.max(bottomRightY, bottomLeftY) + bottomPad - y;

    return {
      x, y, width, height, sag, curl, crest, release, opening: topRightXProg,
      refraction: Math.min(1, release * (0.86 + Math.max(0, velocity) * 0.14)),
      corners: [[leftX, topLeftY], [topRightX, topRightY], [bottomRightX, bottomRightY], [leftX, bottomLeftY]],
      curved: Math.max(progress, follow) > 0.02 && Math.min(progress, follow) < 0.455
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

    // Trace the traveling crest and trough with tangent-matched cubic segments across all four edges.
    const path = [`M ${point(...inset(corners[0], corners[1]))}`];
    for (let index = 0; index < 4; index++) {
      const from = corners[index];
      const to = corners[(index + 1) % 4];
      const start = inset(from, to);
      const end = inset(to, from);
      const segments = index % 2 === 0 ? 10 : 6;
      const samples = Array.from({ length: segments + 1 }, (_, step) => {
        const t = step / segments;
        const across = index === 0
          ? t + 0.22
          : index === 2
            ? 1 - t
            : index === 1
              ? 1 + (1 - t) * 0.22
              : (1 - t) * 0.22;
        const distance = across - crest;
        const wave = Math.sin(distance * 14.5) * Math.exp(-distance * distance * 11.5);
        const edges = Math.sin(Math.PI * t);
        const horizontal = index === 1
          ? (-sag * 0.42 + curl * 0.36 * wave) * edges
          : index === 3
            ? curl * 0.3 * wave * edges
            : 0;
        const vertical = index === 2
          ? (sag * 0.72 * release + curl * 0.92 * wave) * edges
          : index === 0
            ? curl * (0.24 + wave * 0.78) * edges
            : 0;
        return [
          lerp(start[0], end[0], t) + horizontal,
          lerp(start[1], end[1], t) + vertical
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
    const wfStage = document.getElementById("wf-stage");
    if (wfStage) obs.observe(wfStage);
    signal.addEventListener("abort", () => obs.disconnect(), { once: true });
  }
  const processStories = [...document.querySelectorAll<HTMLElement>("[data-process-story]")];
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
    if (idx === activeStory || !processStories[idx]) return;
    activeStory = idx;
    processStories.forEach((story, i) => { story.hidden = i !== idx; });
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
    const top = morphGeom.runwayDocTop + morphGeom.travel * processPeelScrollEnd;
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
      setStory(manualStory ?? 0);
      return;
    }

    const runwayTop = morphGeom.runwayDocTop - sy;
    const rawProgress = clamp(-runwayTop / morphGeom.travel);
    if (manualStory !== null && Math.abs(sy - manualStoryScroll) > morphGeom.travel * 0.06) {
      manualStory = null;
    }
    const target = rawProgress <= processPeelScrollEnd
      ? rawProgress / processPeelScrollEnd * processPeelEnd
      : lerp(processPeelEnd, 1, (rawProgress - processPeelScrollEnd) / (1 - processPeelScrollEnd));
    const delta = target - smoothMorph;
    const shapingPanel = Math.min(target, smoothMorph) < 0.46;
    const response = 1 - Math.exp(-dt * (shapingPanel ? 4.8 : 11));
    // Bound the peel's speed in both directions, independently of wheel or trackpad input.
    const maxStep = shapingPanel ? dt * processPeelSpeed : 1;
    smoothMorph += Math.abs(delta) < 0.001
      ? delta
      : clamp(delta * response, -maxStep, maxStep);
    const p = smoothMorph;
    trailingMorph = Math.abs(trailingMorph - p) < 0.001
      ? p
      : lerp(trailingMorph, p, 1 - Math.exp(-dt * 13));

    const copyFade = 1 - smoothstep(0.04, 0.16, p);
    // Hold the full-screen workflow cover from p=0.45 to p=0.63 before revealing the step breakdown.
    const interior = smoothstep(0.63, 0.70, Math.min(p, trailingMorph));
    const previewButtonOpacity = 1 - smoothstep(0.03, 0.14, p);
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

    const ribbonEntry = smoothstep(window.innerHeight * 0.82, window.innerHeight * 0.05, runwayTop);
    morphSticky.style.setProperty("--ribbon-draw", ribbonEntry.toFixed(3));

    morphFrame.style.setProperty("--fold-crest", `${(pose.crest * 100).toFixed(2)}%`);
    morphFrame.style.setProperty("--fold-strength", pose.refraction.toFixed(3));
    if (wfSheenMain && wfSheenBias && pose.refraction > 0.006) {
      const cx = pose.crest * 100;
      const amp = 10.5 * pose.refraction;
      const phase = pose.crest * 7.8;
      const sx = (y: number, offset: number) =>
        (cx - (1 - y / 100) * 22 + offset + Math.sin(y * 0.088 - phase) * amp).toFixed(2);
      const curve = (offset: number) =>
        `M ${sx(-14, offset)} -14 C ${sx(18, offset + 3)} 18, ${sx(52, offset - 3)} 52, ${sx(82, offset + 2)} 82 S ${sx(114, offset)} 114, ${sx(114, offset)} 114`;
      wfSheenMain.setAttribute("d", curve(0));
      wfSheenBias.setAttribute("d", curve(4.2));
    }
    morphFrame.style.setProperty("--preview-opacity", (1 - interior).toFixed(3));
    const frameAspect = pose.width / Math.max(1, pose.height);
    const slack = 1 + (2 * (pose.sag * pose.release + pose.curl)) / Math.min(pose.width, pose.height);
    morphFrame.style.setProperty("--preview-scale-x", (slack * Math.max(1, previewAspect / frameAspect)).toFixed(3));
    morphFrame.style.setProperty("--preview-scale-y", (slack * Math.max(1, frameAspect / previewAspect)).toFixed(3));
    morphFrame.style.setProperty("--preview-button-opacity", previewButtonOpacity.toFixed(3));
    morphFrame.style.setProperty("--preview-button-x", (1 / scaleX).toFixed(3));
    morphFrame.style.setProperty("--preview-button-y", (1 / scaleY).toFixed(3));
    if (previewButtonOpacity > 0) {
      const buttonX = (morphGeom.startX + morphGeom.startW / 2 - pose.x) / pose.width;
      const buttonY = (morphGeom.startY + morphGeom.startH * 0.84 - pose.y) / pose.height;
      morphFrame.style.setProperty("--preview-button-left", `${(buttonX * 100).toFixed(2)}%`);
      morphFrame.style.setProperty("--preview-button-top", `${(buttonY * 100).toFixed(2)}%`);
    }
    morphFrame.toggleAttribute("data-preview-hidden", previewButtonOpacity < 0.06);
    morphFrame.toggleAttribute("data-interior-open", interior > 0.08);
    morphFrame.style.setProperty("--interior-open", interior.toFixed(3));
    morphFrame.style.setProperty("--morph-progress", p.toFixed(3));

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

    const storyIdx = manualStory !== null ? manualStory : p < 0.78 ? 0 : p < 0.89 ? 1 : 2;
    setStory(storyIdx);
    if (focusProcess && interior > 0.95) {
      focusProcess = false;
      stepPills[storyIdx]?.focus({ preventScroll: true });
    }
  }

  // 5b. Scroll-driven convex & center-converging liquid-sheet cards (#karya)
  const workSection = document.getElementById("karya");
  const workGrid = document.getElementById("work-grid");
  const workCards = [...document.querySelectorAll<HTMLElement>("#work-grid .project-card")].map((card, idx) => ({
    card,
    media: card.querySelector<HTMLElement>(".project-media"),
    side: idx % 2 === 0 ? -1 : 1,
    smoothBend: 0,
    flat: true
  }));
  let workVisible = false;
  let workVel = 0;
  let workPrevY = window.scrollY;
  let workNeedsSnap = true;

  if (workSection && workCards.length) {
    const obs = new IntersectionObserver(
      entries => { workVisible = entries[0]?.isIntersecting ?? false; },
      { rootMargin: "260px" }
    );
    obs.observe(workSection);
    observers.push(obs);
  }

  function buildConvexCardPath(w: number, h: number, bend: number, side: number, phase: number): string {
    const r = Math.min(22, w * 0.08, h * 0.08);
    const padY = Math.min(34, h * 0.13) * bend;
    const padX = Math.min(22, w * 0.07) * bend;
    const topL = padY * (side < 0 ? 1.15 : 0.65);
    const topR = padY * (side > 0 ? 1.15 : 0.65);
    const botR = h - padY * (side > 0 ? 0.65 : 1.15);
    const botL = h - padY * (side < 0 ? 0.65 : 1.15);
    const leftX = side < 0 ? padX * 0.55 : 0;
    const rightX = w - (side > 0 ? padX * 0.55 : 0);
    const corners = [
      [leftX, topL],
      [rightX, topR],
      [rightX, botR],
      [leftX, botL]
    ];
    const f = (n: number) => n.toFixed(1);
    const pt = (x: number, y: number) => `${f(x)} ${f(y)}`;
    const inset = (a: number[], b: number[]) => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const frac = Math.min(0.22, r / Math.max(1, len));
      return [lerp(a[0], b[0], frac), lerp(a[1], b[1], frac)] as const;
    };

    const waveAmp = Math.min(28, h * 0.11) * bend;
    const sideBow = Math.min(24, w * 0.075) * bend;
    const crest = lerp(1.05, 0.12, clamp(phase));
    const path = [`M ${pt(...inset(corners[0], corners[1]))}`];

    for (let edge = 0; edge < 4; edge++) {
      const from = corners[edge];
      const to = corners[(edge + 1) % 4];
      const start = inset(from, to);
      const end = inset(to, from);
      const segs = edge % 2 === 0 ? 6 : 4;
      const samples = Array.from({ length: segs + 1 }, (_, step) => {
        const t = step / segs;
        const env = Math.sin(Math.PI * t);
        const across = edge === 0 ? t : edge === 2 ? 1 - t : t;
        const dist = across - crest;
        const wave = Math.sin(dist * 10.5) * Math.exp(-dist * dist * 6.5);
        const hx = edge === 1
          ? (side > 0 ? -sideBow : sideBow * 0.45) * env + wave * sideBow * 0.35 * env
          : edge === 3
            ? (side < 0 ? sideBow : -sideBow * 0.45) * env + wave * sideBow * 0.35 * env
            : 0;
        const vy = edge === 0
          ? (-padY * 0.72 + waveAmp * wave) * env
          : edge === 2
            ? (padY * 0.65 + waveAmp * wave) * env
            : 0;
        return [lerp(start[0], end[0], t) + hx, lerp(start[1], end[1], t) + vy];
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

  function renderWorkCards(dt: number) {
    if (!workVisible || !workGrid || !workCards.length || reduced.matches) return;
    if (workGrid.classList.contains("is-transitioning-out") || workGrid.hasAttribute("data-project-return")) {
      workPrevY = window.scrollY;
      workVel = 0;
      workNeedsSnap = true;
      return;
    }
    const sy = window.scrollY;
    const rawVel = workNeedsSnap ? 0 : clamp((sy - workPrevY) / (Math.max(dt, 1 / 120) * 1650), -1, 1);
    workPrevY = sy;
    workVel = workNeedsSnap ? 0 : lerp(workVel, rawVel, 1 - Math.exp(-dt * 10));
    const vh = window.innerHeight;
    const isTwoCol = window.innerWidth > 900;
    const factor = 1 - Math.exp(-dt * 8.5);
    const snap = workNeedsSnap;
    workNeedsSnap = false;

    for (const item of workCards) {
      const r = item.card.getBoundingClientRect();
      // Progress 0 at bottom edge -> 1 when centered in viewport
      const enter = smoothstep(vh * 1.06, vh * 0.3, r.top);
      const targetBend = clamp((1 - enter) * 1.05 + Math.abs(workVel) * 0.55 * (0.4 + (1 - enter) * 0.6));
      item.smoothBend = snap || Math.abs(targetBend - item.smoothBend) < 0.002
        ? targetBend
        : lerp(item.smoothBend, targetBend, factor);
      const b = item.smoothBend;

      const xShift = isTwoCol ? item.side * 66 * (1 - enter) : 0;
      const ry = isTwoCol ? -item.side * 13.5 * b : 0;
      const rx = 14 * b + workVel * 5 * (0.4 + b * 0.6);
      const yShift = 60 * (1 - enter);
      const scale = 1 - 0.075 * (1 - enter);
      const op = 0.22 + 0.78 * smoothstep(0, 0.5, enter);

      item.card.style.setProperty("--work-x", `${xShift.toFixed(2)}px`);
      item.card.style.setProperty("--work-y", `${yShift.toFixed(2)}px`);
      item.card.style.setProperty("--work-ry", `${ry.toFixed(2)}deg`);
      item.card.style.setProperty("--work-rx", `${rx.toFixed(2)}deg`);
      item.card.style.setProperty("--work-scale", scale.toFixed(4));
      item.card.style.setProperty("--work-op", op.toFixed(3));

      if (item.media) {
        if (b > 0.015) {
          item.flat = false;
          const mw = item.media.offsetWidth;
          const mh = item.media.offsetHeight;
          if (mw > 20 && mh > 20) {
            item.media.style.clipPath = `path("${buildConvexCardPath(mw, mh, b, isTwoCol ? item.side : 0, enter)}")`;
          }
        } else if (!item.flat) {
          item.flat = true;
          item.media.style.clipPath = "";
        }
      }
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
    gl.uniform2f(tunnelGL.uMouse, 0, 0);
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

  const galleryRibbons = [...document.querySelectorAll<SVGSVGElement>(".section-ribbon--work, .section-ribbon--collaboration")]
    .map(element => ({ element, top: 0, height: 0 }));

  let lastThemeScrollY = -1;
  let themeDirty = true;
  let layoutCacheDirty = true;
  let heroCoversHeader = false;
  let cachedMaxScroll = 1;
  let cachedDarkBands: { top: number; bottom: number; wide: boolean; dynamic: boolean; el: Element }[] = [];

  const heroPanel = initHeroPanel(reduced, signal, top => {
    if (loco?.lenisInstance) loco.lenisInstance.scrollTo(top);
    else window.scrollTo({ top, behavior: "smooth" });
  }, () => {
    layoutCacheDirty = true;
    themeDirty = true;
    morphGeomDirty = true;
  });

  function measureLayoutCache() {
    const sy = window.scrollY;
    const vw = window.innerWidth;
    cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    for (const ribbon of galleryRibbons) {
      const rect = ribbon.element.getBoundingClientRect();
      ribbon.top = rect.top + sy;
      ribbon.height = rect.height;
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

    for (const { element, top, height } of galleryRibbons) {
      const viewportTop = top - sy;
      const start = window.innerHeight * 0.85;
      const draw = smoothstep(start, start - height * 0.82, viewportTop);
      element.style.setProperty("--ribbon-draw", draw.toFixed(3));
    }

    if (isCasePage) {
      document.documentElement.classList.add("is-dark");
      return;
    }

    let inDark = heroCoversHeader || cachedDarkBands.some(band => {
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
    const heroDark = heroPanel?.render(dt) ?? false;
    if (heroDark !== heroCoversHeader) {
      heroCoversHeader = heroDark;
      themeDirty = true;
    }
    renderMorph(dt);
    renderWorkCards(dt);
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
