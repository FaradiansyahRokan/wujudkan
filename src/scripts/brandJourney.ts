const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const fixed = (v: number) => v.toFixed(1);

function cubic(a: number, b: number, c: number, d: number, t: number) {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

// Hand-crafted organic stop-motion blob corner sets (each pose feels hand-drawn)
const BLOB_SHAPES = [
  "54% 46% 42% 58% / 48% 58% 42% 52%",
  "42% 58% 56% 44% / 56% 40% 60% 44%",
  "60% 40% 44% 56% / 44% 62% 38% 56%",
  "46% 54% 62% 38% / 52% 44% 56% 48%",
  "58% 42% 38% 62% / 46% 54% 46% 54%",
  "44% 56% 52% 48% / 60% 42% 58% 40%"
];

interface BurstState {
  active: boolean;
  startTime: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: string;
  seed: number;
}

export function initBrandJourney(reducedMotion: MediaQueryList) {
  const rootEl = document.getElementById("brand-journey");
  const blob = document.getElementById("bj-blob");
  const turbulence = document.getElementById("bj-turbulence");
  const trailDrops = Array.from(document.querySelectorAll<SVGEllipseElement>("#bj-trail .bj-drop"));
  const burstSplats = Array.from(document.querySelectorAll<SVGEllipseElement>("#bj-burst .bj-splat"));
  const burstStreaks = Array.from(document.querySelectorAll<SVGPathElement>("#bj-burst .bj-streak"));
  const originDot = document.querySelector<HTMLElement>(".site-header .wordmark-dot");
  const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-morph-slot]"));

  if (!rootEl || !blob || !originDot || !slots.length) return;

  const doc = document.documentElement;
  const menuToggle = document.getElementById("menu-toggle");
  const tunnelRunway = document.getElementById("tunnel-runway");

  // Station 0 = header wordmark-dot, stations 1..N = page morph slots
  const stations: HTMLElement[] = [originDot, ...slots];

  let currentStation = 0; // -1 when mid-air
  let lastLanded = 0;
  let lastBoilTick = -1;
  let stampTimeout = 0;

  const burst: BurstState = {
    active: false,
    startTime: 0,
    x: 0,
    y: 0,
    rx: 32,
    ry: 32,
    color: "#d4f86b",
    seed: 1
  };

  function hideTrail() {
    for (const drop of trailDrops) {
      drop.setAttribute("rx", "0");
      drop.setAttribute("ry", "0");
      drop.style.opacity = "0";
    }
  }

  function hideBurst() {
    burst.active = false;
    for (const splat of burstSplats) {
      splat.setAttribute("rx", "0");
      splat.setAttribute("ry", "0");
      splat.style.opacity = "0";
    }
    for (const streak of burstStreaks) {
      streak.setAttribute("d", "");
      streak.style.opacity = "0";
    }
  }

  function triggerBurst(el: HTMLElement, now: number, intensity = 1) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    burst.active = true;
    burst.startTime = now;
    burst.x = r.left + r.width * 0.5;
    burst.y = r.top + r.height * 0.5;
    burst.rx = Math.max(14, r.width * 0.5) * intensity;
    burst.ry = Math.max(14, r.height * 0.5) * intensity;
    burst.color = el.dataset.morphColor || "#d4f86b";
    burst.seed = (burst.seed + 7) % 97;
  }

  function renderBurst(now: number) {
    if (!burst.active) return;
    const elapsed = now - burst.startTime;
    const frameDur = 54; // ~18fps snappy stop-motion hold per burst frame
    const totalFrames = 5;
    const frame = Math.floor(elapsed / frameDur);

    if (frame >= totalFrames) {
      hideBurst();
      return;
    }

    const t = (frame + 1) / totalFrames; // 0.2, 0.4, 0.6, 0.8, 1.0
    const spread = 1 + t * 0.48;
    const shrink = Math.max(0.18, 1 - t * 0.78);
    const op = frame === totalFrames - 1 ? 0.35 : 0.96;

    burstSplats.forEach((splat, idx) => {
      const baseAngle = (idx / burstSplats.length) * Math.PI * 2 + (burst.seed * 0.13);
      const jitter = Math.sin(idx * 3.7 + burst.seed) * 0.24;
      const angle = baseAngle + jitter;
      const reach = spread + (idx % 3) * 0.16 * t;
      const px = burst.x + Math.cos(angle) * (burst.rx * reach + 10 + t * 24);
      const py = burst.y + Math.sin(angle) * (burst.ry * reach + 8 + t * 22);
      const radX = (5.5 + (idx % 4) * 2.8) * shrink;
      const radY = radX * (0.62 + (idx % 2) * 0.32);
      const deg = (angle * 180) / Math.PI;

      splat.setAttribute("cx", fixed(px));
      splat.setAttribute("cy", fixed(py));
      splat.setAttribute("rx", fixed(radX));
      splat.setAttribute("ry", fixed(radY));
      splat.setAttribute("fill", burst.color);
      splat.setAttribute("transform", `rotate(${fixed(deg)} ${fixed(px)} ${fixed(py)})`);
      splat.style.opacity = String(op);
    });

    burstStreaks.forEach((streak, idx) => {
      if (frame >= 3) {
        streak.setAttribute("d", "");
        streak.style.opacity = "0";
        return;
      }
      const angle = (idx / burstStreaks.length) * Math.PI * 2 + 0.4 + burst.seed * 0.1;
      const inner = 0.86 + t * 0.22;
      const outer = inner + 0.36 + t * 0.28;
      const x1 = burst.x + Math.cos(angle) * (burst.rx * inner + 6);
      const y1 = burst.y + Math.sin(angle) * (burst.ry * inner + 6);
      const x2 = burst.x + Math.cos(angle) * (burst.rx * outer + 28);
      const y2 = burst.y + Math.sin(angle) * (burst.ry * outer + 24);
      const mx = (x1 + x2) * 0.5 + Math.cos(angle + 1.57) * (8 - frame * 2);
      const my = (y1 + y2) * 0.5 + Math.sin(angle + 1.57) * (8 - frame * 2);
      streak.setAttribute("d", `M${fixed(x1)} ${fixed(y1)} Q${fixed(mx)} ${fixed(my)} ${fixed(x2)} ${fixed(y2)}`);
      streak.setAttribute("stroke", burst.color);
      streak.setAttribute("stroke-width", fixed(Math.max(1.8, 5.2 - frame * 1.4)));
      streak.style.opacity = String(0.92 - frame * 0.22);
    });
  }

  function applyStationClasses(landedIdx: number, now: number) {
    if (landedIdx === currentStation) return;

    const prevStation = currentStation;
    currentStation = landedIdx;

    // Takeoff splash when leaving a previously landed slot
    if (prevStation >= 0 && landedIdx === -1 && stations[prevStation]) {
      triggerBurst(stations[prevStation], now, 0.72);
    }

    // Landing splash + stop-motion stamp jolt
    if (landedIdx >= 0 && landedIdx !== lastLanded && stations[landedIdx]) {
      const targetEl = stations[landedIdx];
      triggerBurst(targetEl, now, landedIdx === 0 ? 0.65 : 1);
      lastLanded = landedIdx;
      window.clearTimeout(stampTimeout);
      stations.forEach(s => s.classList.remove("is-stamped"));
      targetEl.classList.add("is-stamped");
      stampTimeout = window.setTimeout(() => {
        targetEl.classList.remove("is-stamped");
      }, 260);
    }

    stations.forEach((el, idx) => {
      if (idx === 0) {
        // Header wordmark dot: hollow ring whenever it has left home
        el.classList.toggle("is-hollow", landedIdx !== 0);
      } else {
        const isFilled = idx === landedIdx;
        el.classList.toggle("is-filled", isFilled);
        el.classList.toggle("is-hollow", !isFilled);
      }
    });
  }

  function clear() {
    doc.classList.remove("has-morph-journey");
    blob.hidden = true;
    hideTrail();
    hideBurst();
    stations.forEach(el => {
      el.classList.remove("is-hollow", "is-filled", "is-stamped");
    });
    currentStation = 0;
    lastLanded = 0;
  }

  function getSlotProgress(slot: HTMLElement, vh: number): number {
    const kind = slot.dataset.morphSlot;
    const rect = slot.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return 0;

    if (kind === "tunnel-btn" && tunnelRunway) {
      const rr = tunnelRunway.getBoundingClientRect();
      const travel = Math.max(1, tunnelRunway.offsetHeight - vh);
      const tunnelP = clamp(-rr.top / travel);
      // Start jumping as soon as the tunnel enters top 85% of viewport, land by 22% tunnel progress
      if (rr.top > vh * 0.45) return 0;
      const enterP = clamp((vh * 0.45 - rr.top) / (vh * 0.45));
      return clamp(enterP * 0.55 + clamp(tunnelP / 0.22) * 0.45);
    }

    const centerY = rect.top + rect.height * 0.5;
    const vy = centerY / vh;
    // Start jump when empty slot scrolls into lower viewport (0.94), land right near center (0.56)
    const startY = kind === "card" || kind === "layer" ? 0.96 : 0.92;
    const landY = kind === "card" || kind === "layer" ? 0.56 : 0.54;
    return clamp((startY - vy) / (startY - landY));
  }

  function getClampedRect(el: HTMLElement, vh: number) {
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    // If previous station scrolled above viewport, clamp launch point near top edge so the dive is visible
    const cy = Math.max(-18, Math.min(vh + 28, r.top + r.height * 0.5));
    return {
      cx,
      cy,
      w: Math.max(8, r.width),
      h: Math.max(8, r.height),
      radius: Number(el.dataset.morphRadius || (el === originDot ? 999 : 18)),
      color: el.dataset.morphColor || "#d4f86b"
    };
  }

  function render(now: number) {
    if (
      reducedMotion.matches ||
      doc.hasAttribute("data-brand-splash") ||
      menuToggle?.getAttribute("aria-expanded") === "true" ||
      document.querySelector("dialog[open]")
    ) {
      if (doc.classList.contains("has-morph-journey")) {
        blob.hidden = true;
        hideTrail();
        hideBurst();
      }
      return;
    }

    if (!doc.classList.contains("has-morph-journey")) {
      doc.classList.add("has-morph-journey");
      // Initialize hollow states immediately
      slots.forEach(s => s.classList.add("is-hollow"));
    }

    // Update any active stop-motion splash burst
    renderBurst(now);

    const vh = window.innerHeight;
    const vw = window.innerWidth;

    // Determine active station or in-flight transition from bottom slot up to top
    let landedIdx = 0;
    let flightFrom = -1;
    let flightTo = -1;
    let rawProgress = 0;

    for (let i = slots.length - 1; i >= 0; i--) {
      const p = getSlotProgress(slots[i], vh);
      if (p >= 0.97) {
        landedIdx = i + 1;
        break;
      }
      if (p > 0.03) {
        landedIdx = -1;
        flightFrom = i; // stations[i] (0 = header dot, 1.. = previous slot)
        flightTo = i + 1;
        rawProgress = p;
        break;
      }
    }

    applyStationClasses(landedIdx, now);

    if (landedIdx >= 0 || flightFrom < 0 || flightTo < 0) {
      blob.hidden = true;
      hideTrail();
      return;
    }

    // Stop-motion boil clock (~10.5fps)
    const boilTick = Math.floor(now / 95);
    if (boilTick !== lastBoilTick) {
      lastBoilTick = boilTick;
      if (turbulence) turbulence.setAttribute("seed", String((boilTick % 9) + 1));
    }

    // Quantize flight progress into 7 discrete stop-motion poses (NOT smooth!)
    const STEPS = 7;
    const stepIdx = Math.min(STEPS - 1, Math.max(1, Math.round(rawProgress * STEPS)));
    const p = stepIdx / STEPS;

    const from = getClampedRect(stations[flightFrom], vh);
    const to = getClampedRect(stations[flightTo], vh);

    // High playful jump arc with alternating side flank
    const sideDir = flightTo % 2 === 1 ? 1 : -1;
    const flank = Math.min(vw * 0.16, 150) * sideDir;
    const jumpLift = Math.min(185, Math.max(76, Math.abs(to.cy - from.cy) * 0.32));

    const arcPoint = (t: number) => {
      const ct = clamp(t);
      const x = cubic(from.cx, from.cx + flank, to.cx + flank * 0.6, to.cx, ct);
      const baseY = cubic(from.cy, from.cy - jumpLift * 0.65, to.cy - jumpLift, to.cy, ct);
      const hop = Math.sin(ct * Math.PI) * jumpLift * 0.45;
      return { x, y: baseY - hop };
    };

    const pos = arcPoint(p);
    const ahead = arcPoint(Math.min(1, p + 0.08));
    const behind = arcPoint(Math.max(0, p - 0.08));
    const angleRad = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    const angleDeg = (angleRad * 180) / Math.PI;

    // Mid-air condenses into a kinetic organic ink blob, then expands into the target UI element
    const swell = Math.sin(p * Math.PI);
    const blobCore = 56 + (flightTo % 2) * 14;
    const targetW = mix(from.w, to.w, p);
    const targetH = mix(from.h, to.h, p);
    const curW = mix(targetW, Math.min(Math.max(blobCore, targetW * 0.45), 96), swell * 0.88);
    const curH = mix(targetH, Math.min(Math.max(blobCore * 0.86, targetH * 0.45), 82), swell * 0.88);

    // Squash & stretch + hand-drawn stop-motion wobble
    const boilWobble = ((boilTick % 3) - 1) * 2.8;
    const sx = 1 + swell * 0.24;
    const sy = 1 - swell * 0.18;
    const shape = BLOB_SHAPES[(stepIdx + boilTick) % BLOB_SHAPES.length];

    blob.hidden = false;
    blob.style.width = `${fixed(curW)}px`;
    blob.style.height = `${fixed(curH)}px`;
    blob.style.borderRadius = swell > 0.35 ? shape : `${fixed(mix(from.radius, to.radius, p))}px`;
    blob.style.backgroundColor = to.color;
    blob.style.transform = `translate3d(${fixed(pos.x)}px, ${fixed(pos.y)}px, 0) translate(-50%, -50%) rotate(${fixed(angleDeg * swell * 0.45 + boilWobble)}deg) scale(${sx.toFixed(2)}, ${sy.toFixed(2)})`;

    // Trailing stop-motion ink droplets ("nyiprat" behind the jumping blob!)
    const perpX = -Math.sin(angleRad);
    const perpY = Math.cos(angleRad);

    trailDrops.forEach((drop, idx) => {
      const lag = 0.065 * (idx + 1);
      const tp = p - lag;
      if (tp <= 0.01) {
        drop.setAttribute("rx", "0");
        drop.setAttribute("ry", "0");
        drop.style.opacity = "0";
        return;
      }
      const pt = arcPoint(tp);
      const scatterSign = idx % 2 === 0 ? 1 : -1;
      const scatter = scatterSign * (8 + (idx % 3) * 11 + ((boilTick + idx) % 3) * 4) * swell;
      const dx = pt.x + perpX * scatter;
      const dy = pt.y + perpY * scatter;
      const rx = Math.max(2.5, (11.5 - idx * 1.25) * (0.55 + swell * 0.65));
      const ry = rx * (idx % 2 === 0 ? 0.66 : 0.82);

      drop.setAttribute("cx", fixed(dx));
      drop.setAttribute("cy", fixed(dy));
      drop.setAttribute("rx", fixed(rx));
      drop.setAttribute("ry", fixed(ry));
      drop.setAttribute("fill", to.color);
      drop.setAttribute("transform", `rotate(${fixed(angleDeg + scatterSign * 18)} ${fixed(dx)} ${fixed(dy)})`);
      drop.style.opacity = String(clamp(swell * 1.25 - idx * 0.08, 0.15, 0.95));
    });
  }

  return { render, clear };
}
