import { runCurtainNavigation } from "./projectTransition";

const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function initCaseDetail(reducedMotion: MediaQueryList, signal: AbortSignal) {
  const stage = document.getElementById("case-stage");
  const viewport = document.getElementById("case-viewport");
  const track = document.getElementById("case-track");
  const entry = document.getElementById("case-entry");
  const progressFill = document.getElementById("case-progress-fill");
  const scrollCue = document.getElementById("case-scroll-cue");
  const nextFill = document.getElementById("case-next-fill");
  const nextDrawer = document.getElementById("case-next-drawer");

  if (!stage || !viewport || !track) return null;

  const mqDesktop = window.matchMedia("(min-width: 960px)");
  const isHorizontal = () => mqDesktop.matches && !reducedMotion.matches;

  let maxScroll = 0;
  let targetX = 0;
  let currentX = 0;
  let overscrollCharge = 0;
  let lastOverscrollTime = 0;
  let triggeredNext = false;
  const mountTime = performance.now();

  const nextHref = stage.dataset.nextHref || "";
  const nextBg = stage.dataset.nextBg || "#0f1613";
  const nextAccent = stage.dataset.nextAccent || "#d4f86b";

  function measure() {
    if (!isHorizontal()) {
      maxScroll = 0;
      targetX = 0;
      currentX = 0;
      track.style.transform = "";
      if (entry) entry.style.opacity = "";
      return;
    }
    maxScroll = Math.max(0, track.scrollWidth - viewport.clientWidth);
    targetX = clamp(targetX, 0, maxScroll);
    currentX = clamp(currentX, 0, maxScroll);
  }

  measure();
  window.addEventListener("resize", measure, { passive: true, signal });
  // Re-measure once images finish decoding
  track.querySelectorAll("img").forEach(img => {
    if (!img.complete) img.addEventListener("load", measure, { once: true, signal });
  });

  // Wheel / trackpad input -> horizontal track + end-of-track overscroll charge
  window.addEventListener(
    "wheel",
    e => {
      if (!isHorizontal()) return;
      if (document.querySelector("dialog[open]")) return;
      const menuBtn = document.getElementById("menu-toggle");
      if (menuBtn?.getAttribute("aria-expanded") === "true") return;

      e.preventDefault();
      // Ignore residual overscroll wheel momentum right after entering a new project
      if (performance.now() - mountTime < 420) return;
      // Normalize vertical or horizontal wheel delta
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const nextTarget = targetX + delta * 1.15;

      if (nextTarget > maxScroll && maxScroll > 0 && delta > 0 && currentX >= maxScroll - 24) {
        targetX = maxScroll;
        overscrollCharge = clamp(overscrollCharge + Math.min(0.18, delta / 720), 0, 1);
        lastOverscrollTime = performance.now();
        if (overscrollCharge >= 1 && !triggeredNext && nextHref) {
          triggeredNext = true;
          runCurtainNavigation(nextHref, nextBg, nextAccent);
        }
      } else {
        targetX = clamp(nextTarget, 0, maxScroll);
        if (delta < 0) overscrollCharge = Math.max(0, overscrollCharge - 0.14);
      }
    },
    { passive: false, signal }
  );

  // Keyboard navigation
  window.addEventListener(
    "keydown",
    e => {
      if (!isHorizontal()) return;
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
        e.preventDefault();
        targetX = clamp(targetX + window.innerWidth * 0.45, 0, maxScroll);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        targetX = clamp(targetX - window.innerWidth * 0.45, 0, maxScroll);
      }
    },
    { signal }
  );

  // Pointer drag support for desktop track
  let dragging = false;
  let dragStartX = 0;
  let dragStartTarget = 0;
  viewport.addEventListener(
    "pointerdown",
    e => {
      if (!isHorizontal() || e.button !== 0) return;
      if ((e.target as Element)?.closest("a, button")) return;
      dragging = true;
      dragStartX = e.clientX;
      dragStartTarget = targetX;
      viewport.classList.add("is-dragging");
    },
    { signal }
  );
  window.addEventListener(
    "pointermove",
    e => {
      if (!dragging) return;
      const dx = dragStartX - e.clientX;
      targetX = clamp(dragStartTarget + dx * 1.35, 0, maxScroll);
    },
    { passive: true, signal }
  );
  window.addEventListener(
    "pointerup",
    () => {
      if (!dragging) return;
      dragging = false;
      viewport.classList.remove("is-dragging");
    },
    { signal }
  );

  function render(now: number) {
    if (!isHorizontal()) return;

    currentX = lerp(currentX, targetX, 0.11);
    if (Math.abs(targetX - currentX) < 0.1) currentX = targetX;

    track.style.transform = `translate3d(${(-currentX).toFixed(2)}px, 0, 0)`;

    const pct = maxScroll > 0 ? clamp(currentX / maxScroll) : 0;
    if (progressFill) progressFill.style.transform = `scaleX(${pct.toFixed(4)})`;

    // Fade entry metadata smoothly as it glides off-left (Lusion-style)
    if (entry) {
      const entryFade = 1 - clamp(currentX / (window.innerWidth * 0.55));
      entry.style.opacity = entryFade.toFixed(3);
    }

    // Hide bottom-right scroll cue once user begins exploring
    if (scrollCue) {
      scrollCue.classList.toggle("is-hidden", currentX > 60);
    }

    // Decay overscroll charge smoothly when user pauses before hitting 100%
    if (overscrollCharge > 0 && !triggeredNext && now - lastOverscrollTime > 160) {
      overscrollCharge = Math.max(0, overscrollCharge - 0.025);
    }
    if (nextFill) {
      nextFill.style.transform = `scaleX(${overscrollCharge.toFixed(3)})`;
    }
    if (nextDrawer) {
      nextDrawer.classList.toggle("is-charging", overscrollCharge > 0.04);
    }
  }

  return { render, measure };
}
