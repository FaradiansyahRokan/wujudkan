import { MORPH_STORIES } from "../data/studio";
import { HERO_FS, MORPH_FS, TUNNEL_FS, initShaderCanvas, syncCanvasSize } from "./webgl";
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

  // 5. Organic FLIP Expanding Showcase + Elastic Wave/Pinch Silhouette + WebGL Fluid Shader
  const morphSection = document.getElementById("proses");
  const morphRunway = document.getElementById("morph-runway");
  const morphSticky = document.getElementById("morph-sticky");
  const morphSlot = document.getElementById("morph-slot");
  const morphWrap = document.getElementById("morph-frame-wrap");
  const morphFrame = document.getElementById("morph-frame");
  const morphPeelStroke = document.getElementById("morph-peel-stroke");
  const morphCopy = document.getElementById("morph-copy");
  const morphRailTop = document.getElementById("morph-rail-top");
  const morphRailBottom = document.getElementById("morph-rail-bottom");
  const morphRailPhase = document.getElementById("morph-rail-phase");
  const morphCanvas = document.getElementById("morph-canvas") as HTMLCanvasElement | null;
  const morphUiCard = document.getElementById("morph-ui-card");
  const morphGL = morphCanvas ? initShaderCanvas(morphCanvas, MORPH_FS) : null;

  const morphPtr = { x: 0, y: 0 };
  let morphVisible = false;
  let morphGeomDirty = true;
  let morphCanvasSize = { w: 1, h: 1 };
  let morphPathFlat = false;
  let morphGeom = {
    startX: 0,
    startY: 0,
    startW: 480,
    startH: 310,
    topMargin: 92,
    endW: 960,
    endH: 560,
    travel: 1000,
    runwayDocTop: 0,
    secDocTop: 0
  };

  function measureMorphGeom() {
    if (!morphSticky || !morphSlot || !morphRunway || !morphSection || !morphWrap) return;
    const sy = window.scrollY;
    const stickyRect = morphSticky.getBoundingClientRect();
    const slotRect = morphSlot.getBoundingClientRect();
    const runwayRect = morphRunway.getBoundingClientRect();
    const secRect = morphSection.getBoundingClientRect();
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
      runwayDocTop: runwayRect.top + sy,
      secDocTop: secRect.top + sy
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
    }
    morphGeomDirty = false;
  }

  /**
   * Builds a smooth, elastic Bézier silhouette with live edge pinches ("cubitan"),
   * traveling fluid waves, and an asymmetric corner peel curl.
   */
  function buildElasticWavePath(
    w: number,
    h: number,
    r: number,
    peel: number,
    vel: number,
    t: number,
    mx: number,
    my: number
  ): string {
    const pad = Math.min(26, 4 + peel * 14 + Math.min(1, Math.abs(vel)) * 10);
    const x0 = pad;
    const y0 = pad;
    const x1 = Math.max(x0 + 40, w - pad);
    const y1 = Math.max(y0 + 40, h - pad);
    const cw = x1 - x0;
    const ch = y1 - y0;

    // Asymmetric peel corner radii (top-right curls deeper like a peeled sheet)
    const rTL = Math.min(cw * 0.25, ch * 0.25, r + peel * 18);
    const rTR = Math.min(cw * 0.34, ch * 0.34, r + peel * 68);
    const rBR = Math.min(cw * 0.25, ch * 0.25, r + peel * 16);
    const rBL = Math.min(cw * 0.30, ch * 0.30, r + peel * 44);

    // Elastic pinch ("cubitan") + traveling fluid waves along all 4 sides
    const waveAmp = 3.5 + peel * 20 + Math.min(1.4, Math.abs(vel)) * 18;
    const topPinch = peel * 38 + clamp(vel, -1.2, 1.2) * 44 + Math.sin(t * 2.2) * waveAmp - my * 10;
    const topS = Math.cos(t * 1.7 + 0.7) * (waveAmp * 0.85);

    const rightPinch = -peel * 34 + Math.sin(t * 2.0 + 1.5) * waveAmp + mx * 12;
    const rightS = Math.cos(t * 1.9 + 2.1) * (waveAmp * 0.9);

    const botPinch = peel * 36 - clamp(vel, -1.2, 1.2) * 44 + Math.cos(t * 2.1 + 2.4) * waveAmp + my * 10;
    const botS = Math.sin(t * 1.6 + 1.1) * (waveAmp * 0.85);

    const leftPinch = peel * 32 + Math.sin(t * 1.85 + 3.1) * waveAmp - mx * 12;
    const leftS = Math.cos(t * 1.75 + 0.4) * (waveAmp * 0.85);

    // Peel pulls top-right corner slightly inward diagonally
    const trPullX = peel * 26;
    const trPullY = peel * 18;
    const f = (n: number) => n.toFixed(1);

    return [
      `M ${f(x0 + rTL)} ${f(y0)}`,
      // Top edge (wavy elastic curve with center pinch)
      `C ${f(x0 + cw * 0.34)} ${f(y0 + topPinch - topS)}, ${f(x0 + cw * 0.66)} ${f(y0 + topPinch + topS)}, ${f(x1 - rTR - trPullX)} ${f(y0 + trPullY)}`,
      // Top-right peeled corner
      `Q ${f(x1 - trPullX * 0.25)} ${f(y0 + trPullY * 0.25)}, ${f(x1)} ${f(y0 + rTR + trPullY)}`,
      // Right edge (billowing / pinching wave)
      `C ${f(x1 - rightPinch + rightS)} ${f(y0 + ch * 0.36)}, ${f(x1 - rightPinch - rightS)} ${f(y0 + ch * 0.66)}, ${f(x1)} ${f(y1 - rBR)}`,
      // Bottom-right corner
      `Q ${f(x1)} ${f(y1)}, ${f(x1 - rBR)} ${f(y1)}`,
      // Bottom edge (wavy elastic curve with opposite pinch)
      `C ${f(x0 + cw * 0.66)} ${f(y1 - botPinch + botS)}, ${f(x0 + cw * 0.34)} ${f(y1 - botPinch - botS)}, ${f(x0 + rBL)} ${f(y1)}`,
      // Bottom-left peeled corner
      `Q ${f(x0)} ${f(y1)}, ${f(x0)} ${f(y1 - rBL)}`,
      // Left edge (trailing elastic pinch & wave)
      `C ${f(x0 + leftPinch - leftS)} ${f(y0 + ch * 0.66)}, ${f(x0 + leftPinch + leftS)} ${f(y0 + ch * 0.34)}, ${f(x0)} ${f(y0 + rTL)}`,
      // Top-left corner
      `Q ${f(x0)} ${f(y0)}, ${f(x0 + rTL)} ${f(y0)}`,
      "Z"
    ].join(" ");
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
  }

  const storyIndex = document.getElementById("story-index");
  const storyTitle = document.getElementById("story-title");
  const storyDesc = document.getElementById("story-desc");
  const morphMetrics = document.getElementById("morph-metrics");
  const morphStatus = document.getElementById("morph-status-text");
  const uiWinTitle = document.getElementById("ui-window-title");
  const stepPills = [...document.querySelectorAll<HTMLButtonElement>("[data-step-pill]")];

  let activeStory = -1;
  let manualStory: number | null = null;
  let smoothMorph = 0;
  let prevScrollY = window.scrollY;
  let scrollVel = 0;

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
    if (morphMetrics) {
      morphMetrics.innerHTML = st.metrics
        .map(([val, lbl]) => `<div><b>${val}</b><span>${lbl}</span></div>`)
        .join("");
    }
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
    if (!morphSection || !morphRunway || !morphSticky || !morphSlot || !morphFrame || !morphWrap || !morphVisible) {
      prevScrollY = window.scrollY;
      return;
    }

    if (morphGeomDirty) measureMorphGeom();

    const sy = window.scrollY;
    const secTop = morphGeom.secDocTop - sy;
    const ribDraw = clamp((window.innerHeight - secTop) / (window.innerHeight * 1.1));
    morphSection.style.setProperty("--ribbon-draw", ribDraw.toFixed(3));

    // Spring-smoothed scroll velocity for elastic wave & pinch response
    const dy = sy - prevScrollY;
    prevScrollY = sy;
    const rawVel = clamp(dy / 42, -1.5, 1.5);
    scrollVel = lerp(scrollVel, rawVel, 0.14);

    if (reduced.matches) {
      morphFrame.style.setProperty("--chart-draw", "1");
      morphFrame.style.setProperty("--morph-progress", "1");
      setStory(0);
      return;
    }

    const runwayTop = morphGeom.runwayDocTop - sy;
    const rawProgress = clamp(-runwayTop / morphGeom.travel);
    if (Math.abs(rawProgress - smoothMorph) > 0.06) manualStory = null;
    smoothMorph = lerp(smoothMorph, rawProgress, 0.11);
    const p = smoothMorph;

    const copyFade = 1 - smoothstep(0.0, 0.11, p);
    const expand = easeOutCubic(smoothstep(0.05, 0.36, p));
    const teaserOp = 1 - smoothstep(0.08, 0.2, p);
    const interior = smoothstep(0.26, 0.42, p);

    const { startX, startY, startW, startH, topMargin, endW, endH } = morphGeom;

    // 3D Peel + Elastic Wave/Pinch Silhouette + Weightless Floating (100% GPU composited)
    const peel = Math.sin(Math.PI * expand);
    const outPeel = smoothstep(0.84, 1.0, p);
    const activePeel = Math.max(peel, outPeel * 0.72);
    const tSec = time * 0.0014;
    const floatY = Math.sin(tSec) * 6.5;
    const floatRotX = Math.cos(tSec * 0.85) * 1.4;
    const floatRotY = Math.sin(tSec * 0.7) * 1.6;

    const sx = lerp(startW / endW, 1, expand);
    const syScale = lerp(startH / endH, 1, expand);
    const curX = lerp(startX, 0, expand);
    const curY = lerp(startY, topMargin, expand) + floatY - peel * 20;
    const liftZ = peel * 82 + (1 - expand) * 10;
    const rotX = peel * 15 - outPeel * 7 + floatRotX - morphPtr.y * 2.2;
    const rotY = -peel * 12 + floatRotY + morphPtr.x * 2.5;
    const rotZ = -peel * 2.6 + Math.sin(tSec * 0.5) * 0.4;

    morphWrap.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, ${liftZ.toFixed(1)}px) scale3d(${sx.toFixed(4)}, ${syScale.toFixed(4)}, 1) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg)`;
    morphWrap.style.setProperty("--peel", activePeel.toFixed(3));

    // Apply elastic Bézier silhouette during peel/scroll motion; release clip-path when flat to save GPU rasterization
    if (activePeel > 0.015 || Math.abs(scrollVel) > 0.025) {
      morphPathFlat = false;
      const wavePath = buildElasticWavePath(
        endW,
        endH,
        lerp(22, 26, expand),
        activePeel,
        scrollVel,
        tSec,
        morphPtr.x,
        morphPtr.y
      );
      morphFrame.style.clipPath = `path("${wavePath}")`;
      if (morphPeelStroke) morphPeelStroke.setAttribute("d", wavePath);
    } else if (!morphPathFlat) {
      morphPathFlat = true;
      morphFrame.style.clipPath = "";
      if (morphPeelStroke) morphPeelStroke.setAttribute("d", "");
    }

    morphFrame.style.setProperty("--peel", activePeel.toFixed(3));
    morphFrame.style.setProperty("--peel-sweep", expand.toFixed(3));
    morphFrame.style.setProperty("--teaser-op", teaserOp.toFixed(3));
    morphFrame.style.setProperty("--interior-open", interior.toFixed(3));
    morphFrame.style.setProperty("--morph-progress", p.toFixed(3));
    morphFrame.style.setProperty("--chart-draw", smoothstep(0.28, 0.82, p).toFixed(3));

    if (morphCanvas && morphGL && morphVisible) {
      const { w, h } = morphCanvasSize;
      const { gl } = morphGL;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(morphGL.uRes, w, h);
      gl.uniform1f(morphGL.uTime, time * 0.001);
      gl.uniform2f(morphGL.uMouse, morphPtr.x, morphPtr.y);
      gl.uniform1f(morphGL.uProgress, activePeel + Math.min(0.6, Math.abs(scrollVel) * 0.45));
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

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
    renderMorph(time);
    renderTunnel(time);
    caseDetail?.render(time);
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
