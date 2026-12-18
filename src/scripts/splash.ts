declare global {
  interface Window {
    __wujudkanBooted?: boolean;
  }
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
const ease = (value: number) => value * value * (3 - 2 * value);
const between = (time: number, start: number, end: number) => ease(clamp((time - start) / (end - start)));
const out = (value: number) => 1 - (1 - value) ** 3;
const fixed = (value: number) => value.toFixed(2);
const takeoff = 1230;
const touchdown = 2190;
const finishAt = 2270;

function heldPose(time: number) {
  const step = time < takeoff ? 1000 / 14 : 1000 / 20;
  const base = time < takeoff ? 0 : takeoff;
  // The ink moves on held drawings, then the last few pixels settle continuously.
  return time >= touchdown - 125 ? time : base + Math.floor((time - base) / step) * step;
}

function center(element: Element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, width };
}

function arc(from: number, controlA: number, controlB: number, to: number, t: number) {
  const u = 1 - t;
  return u ** 3 * from + 3 * u ** 2 * t * controlA + 3 * u * t ** 2 * controlB + t ** 3 * to;
}

function markPath(radius: number, point: number) {
  // A circle becomes the header's leaf as its top-right corner draws to a point.
  const r = fixed(radius);
  const corner = fixed(radius * (1 - point));
  const tip = fixed(radius * point);
  const turn = point >= .999
    ? `L${r} -${r}`
    : `H${tip} A${corner} ${corner} 0 0 1 ${r} -${tip}`;
  return `M0 -${r} ${turn} V0 A${r} ${r} 0 0 1 0 ${r} A${r} ${r} 0 0 1 -${r} 0 A${r} ${r} 0 0 1 0 -${r}Z`;
}

export function runBrandSplash(reducedMotion: MediaQueryList, onFinish?: () => void) {
  const splash = document.querySelector<HTMLElement>("#preloader");
  const target = document.querySelector<HTMLElement>(".site-header .wordmark-dot");
  const anchor = splash?.querySelector(".preloader-seed-anchor");
  const fluid = splash?.querySelector<SVGSVGElement>(".preloader-fluid");
  const drop = fluid?.querySelector<SVGPathElement>(".preloader-drop");
  const liquidLayer = fluid?.querySelector<SVGGElement>(".preloader-liquid");
  const ink = fluid?.querySelector<SVGGElement>(".preloader-ink");
  const wake = fluid?.querySelector<SVGGElement>(".preloader-wake");
  const wakeBody = wake?.querySelector<SVGPathElement>(".preloader-wake-body");
  const wakeDrops = Array.from(wake?.querySelectorAll("circle") ?? []);
  const glint = fluid?.querySelector<SVGPathElement>(".preloader-drop-glint");
  const pencil = fluid?.querySelector<SVGPathElement>(".preloader-pencil");
  const cluster = fluid?.querySelector<SVGGElement>(".preloader-drops");
  const letters = Array.from(splash?.querySelectorAll<HTMLElement>(".preloader-char") ?? []);
  const droplets = Array.from(cluster?.querySelectorAll("circle") ?? []);
  const root = document.documentElement;
  let frame = 0;
  let finished = false;

  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(frame);
    listeners.abort();
    if (splash?.isConnected) {
      root.removeAttribute("data-brand-splash");
      splash.remove();
    }
    onFinish?.();
  }
  const listeners = new AbortController();

  if (!splash || !target || !anchor || !fluid || !drop || !liquidLayer || !ink || !wake || !wakeBody || !glint || !pencil || !cluster || !letters.length ||
      window.__wujudkanBooted || reducedMotion.matches || document.hidden ||
      !root.hasAttribute("data-brand-splash")) {
    finish();
    return finish;
  }
  window.__wujudkanBooted = true;

  let origin = center(anchor);
  let destination = center(target);
  let unit = fluid.clientWidth / 100;
  let letterOffsets: number[] = [];
  let destinationColor = getComputedStyle(target).backgroundColor;
  let previousPose = -1;

  function measure() {
    if (!splash?.isConnected || !anchor || !target || !fluid) return;
    previousPose = -1;
    origin = center(anchor);
    destination = center(target);
    unit = Math.max(.01, fluid.clientWidth / 100);
    destinationColor = getComputedStyle(target).backgroundColor;
    // The static parent supplies the glyph position while its letter is translated.
    letterOffsets = letters.map(letter => origin.x - center(letter.parentElement ?? letter).x);
  }

  // Inline wrappers reserve the true wordmark layout while their glyphs move.
  measure();
  window.addEventListener("resize", measure, { signal: listeners.signal });
  document.fonts.ready.then(() => { if (!finished) measure(); });
  reducedMotion.addEventListener("change", () => { if (reducedMotion.matches) finish(); }, { signal: listeners.signal });
  document.addEventListener("visibilitychange", () => { if (document.hidden) finish(); }, { signal: listeners.signal });
  window.addEventListener("keydown", event => {
    if (event.key === "Tab" || event.key === "Escape") finish();
  }, { signal: listeners.signal });

  function flightPoint(time: number) {
    const travel = between(time, takeoff, touchdown);
    return {
      x: arc(origin.x, origin.x + 16, destination.x + 74, destination.x, travel),
      y: arc(origin.y, origin.y - Math.min(170, origin.y * .36), destination.y + 45, destination.y, travel)
    };
  }

  let start: number | undefined;
  function paint(now: number) {
    if (!splash?.isConnected || !fluid || !drop || !liquidLayer || !ink || !wake || !wakeBody || !glint || !pencil || !cluster) {
      finish();
      return;
    }
    start ??= now;
    const elapsed = now - start;
    if (elapsed >= finishAt) {
      finish();
      return;
    }

    const spread = between(elapsed, 1180, 2040);
    splash.style.setProperty("--splash-opening", `${fixed(spread * 158)}%`);
    splash.style.setProperty("--splash-bg", String(1 - between(elapsed, 1790, 2150)));
    frame = requestAnimationFrame(paint);

    const time = heldPose(elapsed);
    if (time === previousPose) return;
    previousPose = time;

    const pull = between(time, 850, 1290);
    const volume = between(time, 170, 480);
    const merge = between(time, 410, 1060);
    const liquid = volume * (1 - merge);
    const landing = between(time, 1605, touchdown);
    const restRadius = mix(8.3, 12.4, pull);
    const radius = mix(restRadius, destination.width / (unit * 2), landing);
    const driftX = Math.sin(time * .010) * 12 * liquid;
    const driftY = Math.cos(time * .012) * 12 * liquid;
    const head = flightPoint(time);
    fluid.style.transform = `translate3d(${fixed(head.x)}px,${fixed(head.y)}px,0) translate(-50%,-50%)`;
    fluid.style.color = `color-mix(in srgb, var(--lime), ${destinationColor} ${landing * 100}%)`;
    drop.setAttribute("d", markPath(radius, mix(.28 * merge * (1 - pull), 1, landing)));
    drop.style.opacity = String(volume);
    drop.style.transform = `translate(${fixed(driftX * .4)}px,${fixed(driftY * .3)}px) scale(${fixed(1 + liquid * .28)},${fixed(1 - liquid * .16)})`;
    ink.style.filter = time >= 2040 ? "none" : "";

    const wakeAmount = between(time, takeoff, takeoff + 185) * (1 - between(time, 1940, 2160));
    wake.style.opacity = String(wakeAmount);
    if (wakeAmount > 0 && time < touchdown) {
      const local = (delay: number) => {
        const point = flightPoint(time - delay);
        return { x: (point.x - head.x) / unit, y: (point.y - head.y) / unit };
      };
      const middle = local(66);
      const tip = local(132);
      const distance = Math.hypot(middle.x, middle.y) || 1;
      const nx = -middle.y / distance;
      const ny = middle.x / distance;
      const xy = (x: number, y: number) => `${fixed(x)} ${fixed(y)}`;
      const side = radius * .76;
      const softness = radius * .38;
      const tipWidth = radius * .1;
      wakeBody.setAttribute("d", [
        `M${xy(nx * side, ny * side)}`,
        `Q${xy(middle.x + nx * softness, middle.y + ny * softness)} ${xy(tip.x + nx * tipWidth, tip.y + ny * tipWidth)}`,
        `Q${xy(tip.x + middle.x * .1, tip.y + middle.y * .1)} ${xy(tip.x - nx * tipWidth, tip.y - ny * tipWidth)}`,
        `Q${xy(middle.x - nx * softness, middle.y - ny * softness)} ${xy(-nx * side, -ny * side)}Z`
      ].join(" "));

      wakeDrops.forEach((droplet, index) => {
        const point = local(144 + index * 26);
        const offset = (index % 2 === 0 ? 1 : -1) * (2 + index * 2) * wakeAmount;
        droplet.setAttribute("cx", fixed(point.x + nx * offset));
        droplet.setAttribute("cy", fixed(point.y + ny * offset));
        droplet.setAttribute("r", fixed(radius * (.27 - index * .063) * wakeAmount));
      });
    }

    const glintRadius = radius * (1 + liquid * .16);
    glint.setAttribute("d", `M${fixed(-glintRadius * .61)} ${fixed(-glintRadius * .19)} Q${fixed(-glintRadius * .44)} ${fixed(-glintRadius * .68)} ${fixed(glintRadius * .08)} ${fixed(-glintRadius * .66)}`);
    glint.style.opacity = String(volume * (1 - between(time, 1910, 2050)) * .7);
    pencil.style.opacity = String(between(time, 210, 430) * (1 - between(time, 720, 1050)) * .66);
    pencil.style.transform = `rotate(${fixed(Math.sin(time * .008) * 12)}deg) scale(${fixed(1 + liquid * .12)})`;

    if (time >= 1120 && liquidLayer.hasAttribute("filter")) liquidLayer.removeAttribute("filter");
    const density = between(time, 130, 300) * (1 - between(time, 940, 1090));
    cluster.style.opacity = String(density);
    droplets.forEach((droplet, index) => {
      const angle = index * Math.PI / 3 - time * (.0032 + index * .00024);
      const swing = (1 - merge) * (21 + index % 3 * 5 + Math.sin(time * .012 + index) * 6);
      const radius = (6.8 + index % 3 * 1.7) * (1 - merge * .78);
      droplet.setAttribute("cx", fixed(Math.cos(angle) * swing + driftX));
      droplet.setAttribute("cy", fixed(Math.sin(angle) * swing * .72 + driftY));
      droplet.setAttribute("r", fixed(radius));
    });

    letters.forEach((letter, index) => {
      const entry = out(clamp((time - index * 32) / 465));
      const fold = between(time, 855 + (letters.length - 1 - index) * 14, 1215 + index * 7);
      const offsetX = (letterOffsets[index] ?? 0) * fold;
      const offsetY = (1 - entry) * 65 - Math.sin(Math.PI * fold) * (8 + index * 2);
      letter.style.transform = `translate3d(${fixed(offsetX)}px,${fixed(offsetY)}px,0) rotate(${fixed((1 - entry) * (index % 2 ? 9 : -9) + fold * 7)}deg) scale(${fixed(1 - fold * .94)})`;
      letter.style.opacity = String(entry * (1 - between(fold, .22, 1)));
    });

    const exposure = Math.floor(time / 72);
    splash.style.setProperty("--splash-grain-x", `${(exposure * 17) % 137}px`);
    splash.style.setProperty("--splash-grain-y", `${(exposure * 31) % 137}px`);
    splash.style.setProperty("--splash-ripple", String(Math.sin(Math.PI * between(time, 190, 1030))));
  }

  frame = requestAnimationFrame(paint);
  return finish;
}
