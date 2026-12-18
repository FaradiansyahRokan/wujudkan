const clamp = (value: number) => Math.max(0, Math.min(1, value));
const ease = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

export function initHeroPanel(
  reduced: MediaQueryList,
  signal: AbortSignal,
  scrollTo: (top: number) => void,
  layoutChanged: () => void
) {
  const runway = document.getElementById("hero-runway");
  const pin = runway?.querySelector<HTMLElement>(".hero-pin");
  const stage = document.getElementById("hero-stage");
  const content = document.getElementById("hero-panel-content");
  const cue = document.getElementById("hero-scroll-cue");
  const previewServices = document.getElementById("hero-preview-services");
  const intro = document.getElementById("hero-top") as HTMLElement | null;
  if (!runway || !pin || !stage || !content || !cue) return;

  let dirty = true;
  let focusContent = false;
  let progress = 0;
  let lastPaint = "";
  let metrics = { top: 0, pinTop: 0, peek: 0, travel: 1, hold: 0, overflow: 0, height: 0 };

  function syncPreference() {
    if (!runway || !content || !cue) return;
    runway.toggleAttribute("data-enhanced", !reduced.matches);
    content.inert = !reduced.matches;
    cue.hidden = reduced.matches;
    if (previewServices) previewServices.hidden = reduced.matches;
    focusContent = false;
    dirty = true;
  }

  syncPreference();
  reduced.addEventListener("change", syncPreference, { signal });
  window.addEventListener("resize", () => { dirty = true; }, { passive: true, signal });
  const observer = new ResizeObserver(() => { dirty = true; });
  observer.observe(content);
  if (intro) observer.observe(intro);
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });

  function measure() {
    if (!runway || !pin || !stage || !cue) return;
    const height = stage.offsetHeight;
    const overflow = Math.max(0, height - window.innerHeight);
    runway.style.setProperty("--hero-overflow", `${overflow}px`);
    const hold = reduced.matches ? 0 : pin.offsetHeight;
    metrics = {
      top: runway.getBoundingClientRect().top + window.scrollY,
      pinTop: Number.parseFloat(getComputedStyle(pin).top) || 0,
      peek: Math.min(height, (Number.parseFloat(getComputedStyle(cue).top) || 100) * 2),
      travel: Math.max(1, runway.offsetHeight - pin.offsetHeight - hold - overflow),
      hold,
      overflow,
      height
    };
    progress = clamp((window.scrollY - metrics.top + metrics.pinTop) / metrics.travel);
    lastPaint = "";
    dirty = false;
    layoutChanged();
  }

  cue.addEventListener("click", () => {
    if (reduced.matches) return;
    if (dirty) measure();
    focusContent = true;
    scrollTo(metrics.top - metrics.pinTop + metrics.travel);
  }, { signal });

  return {
    render(dt: number) {
      if (dirty) measure();
      const y = window.scrollY;
      const naturalTop = metrics.top - y;
      if (reduced.matches) return naturalTop <= 52 && naturalTop + metrics.height >= 18;

      const distance = y - (metrics.top - metrics.pinTop);
      const target = clamp(distance / metrics.travel);
      progress += Math.abs(target - progress) < 0.001
        ? target - progress
        : (target - progress) * (1 - Math.exp(-dt * 13));
      const open = ease(progress);
      const reveal = ease((progress - 0.37) / 0.48);
      const hint = 1 - ease(progress / 0.24);
      const reading = Math.min(metrics.overflow, Math.max(0, distance - metrics.travel));
      const shift = metrics.pinTop * open + reading;
      const viewportHeight = metrics.peek + (metrics.height - metrics.peek) * open;
      const crop = Math.max(0, metrics.height - viewportHeight);
      const corner = 28 * (1 - open);
      const paint = [shift, crop, corner, reveal, hint].map(value => value.toFixed(3)).join(":");
      if (paint !== lastPaint) {
        lastPaint = paint;
        stage.style.setProperty("--hero-shift", `${-shift}px`);
        stage.style.setProperty("--hero-crop", `${crop}px`);
        stage.style.setProperty("--hero-corner", `${corner}px`);
        stage.style.setProperty("--hero-open", open.toFixed(4));
        stage.style.setProperty("--hero-copy", reveal.toFixed(3));
        stage.style.setProperty("--hero-copy-y", `${18 * (1 - reveal)}px`);
        stage.style.setProperty("--hero-shade", (0.17 + reveal * 0.75).toFixed(3));
        stage.style.setProperty("--hero-cue", hint.toFixed(3));
        if (intro) {
          intro.style.setProperty("--hero-recede", open.toFixed(4));
        }
        content.inert = reveal < 0.02;
        cue.hidden = hint < 0.04;
        if (previewServices) previewServices.hidden = hint < 0.04;
      }
      if (focusContent && reveal > 0.93) {
        focusContent = false;
        content.focus({ preventScroll: true });
      }

      const exit = Math.min(0, metrics.travel + metrics.overflow + metrics.hold - distance);
      const visualTop = (distance < 0 ? naturalTop : metrics.pinTop + exit) - shift;
      return visualTop <= 52 && visualTop + viewportHeight >= 18;
    }
  };
}
