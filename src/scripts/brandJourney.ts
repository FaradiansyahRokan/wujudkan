const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const fixed = (v: number) => v.toFixed(1);

function cubic(a: number, b: number, c: number, d: number, t: number) {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

// Hand-crafted organic stop-motion blob silhouettes (boil on twos without heavy SVG filters)
const BLOB_SHAPES = [
  "54% 46% 42% 58% / 48% 58% 42% 52%",
  "42% 58% 56% 44% / 56% 40% 60% 44%",
  "60% 40% 44% 56% / 44% 62% 38% 56%",
  "46% 54% 62% 38% / 52% 44% 56% 48%",
  "58% 42% 38% 62% / 46% 54% 46% 54%",
  "44% 56% 52% 48% / 60% 42% 58% 40%"
];

interface CachedGeom {
  docTop: number;
  left: number;
  w: number;
  h: number;
  radius: number;
  sticky: boolean;
}

interface BurstState {
  active: boolean;
  startTime: number;
  lastFrame: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
  seed: number;
}

export function initBrandJourney(reducedMotion: MediaQueryList) {
  const rootEl = document.getElementById("brand-journey");
  const blob = document.getElementById("bj-blob");
  const trailDrops = Array.from(document.querySelectorAll<SVGPathElement>("#bj-trail .bj-drop"));
  const burstSplats = Array.from(document.querySelectorAll<SVGPathElement>("#bj-burst .bj-splat"));
  const burstStreaks = Array.from(document.querySelectorAll<SVGPathElement>("#bj-burst .bj-streak"));
  const originDot = document.querySelector<HTMLElement>(".site-header .wordmark-dot");
  const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-morph-slot]"));

  if (!rootEl || !blob || !originDot || !slots.length) return;

  const doc = document.documentElement;
  const menuToggle = document.getElementById("menu-toggle");
  const tunnelRunway = document.getElementById("tunnel-runway");

  // Station 0 = header wordmark-dot, stations 1..N = page morph slots
  const stations: HTMLElement[] = [originDot, ...slots];
  let geomCache: CachedGeom[] = [];
  let geomDirty = true;

  let currentStation = 0; // -1 when mid-air
  let lastLanded = 0;
  let lastScrollY = -1;
  let lastBoilTick = -1;
  let trailVisible = false;
  let smoothFlightP = 0;
  let activeFlightTo = -1;
  let stampTimeout = 0;

  const burst: BurstState = {
    active: false,
    startTime: 0,
    lastFrame: -1,
    x: 0,
    y: 0,
    rx: 32,
    ry: 32,
    seed: 1
  };

  function measureAll() {
    const sy = window.scrollY;
    geomCache = stations.map((el, idx) => {
      const r = el.getBoundingClientRect();
      const kind = el.dataset.morphSlot;
      // Header dot, sticky service CTA, and sticky tunnel CTA read live rect; static slots use cached docTop
      const sticky = idx === 0 || kind === "service-btn" || kind === "tunnel-btn";
      return {
        docTop: r.top + sy,
        left: r.left,
        w: Math.max(8, r.width),
        h: Math.max(8, r.height),
        radius: Number(el.dataset.morphRadius || (idx === 0 ? 999 : 18)),
        sticky
      };
    });
    geomDirty = false;
  }

  const onResize = () => {
    geomDirty = true;
    lastScrollY = -1;
  };
  window.addEventListener("resize", onResize, { passive: true });

  function getStationRect(idx: number, sy: number) {
    const g = geomCache[idx];
    if (!g || g.sticky) {
      const r = stations[idx].getBoundingClientRect();
      return {
        top: r.top,
        left: r.left,
        w: Math.max(8, r.width),
        h: Math.max(8, r.height),
        radius: g ? g.radius : Number(stations[idx].dataset.morphRadius || (idx === 0 ? 999 : 18))
      };
    }
    return {
      top: g.docTop - sy,
      left: g.left,
      w: g.w,
      h: g.h,
      radius: g.radius
    };
  }

  function hideTrail() {
    if (!trailVisible) return;
    trailVisible = false;
    for (let i = 0; i < trailDrops.length; i++) {
      trailDrops[i].style.opacity = "0";
    }
  }

  function hideBurst() {
    if (!burst.active && burst.lastFrame === -1) return;
    burst.active = false;
    burst.lastFrame = -1;
    for (let i = 0; i < burstSplats.length; i++) {
      burstSplats[i].style.opacity = "0";
    }
    for (let i = 0; i < burstStreaks.length; i++) {
      burstStreaks[i].style.opacity = "0";
    }
  }

  function triggerBurst(idx: number, sy: number, now: number, intensity = 1) {
    const r = getStationRect(idx, sy);
    if (r.w <= 0 || r.h <= 0) return;
    burst.active = true;
    burst.startTime = now;
    burst.lastFrame = -1;
    burst.x = r.left + r.w * 0.5;
    burst.y = r.top + r.h * 0.5;
    burst.rx = Math.max(14, r.w * 0.5) * intensity;
    burst.ry = Math.max(14, r.h * 0.5) * intensity;
    burst.seed = (burst.seed + 7) % 97;
  }

  function renderBurst(now: number) {
    if (!burst.active) return;
    const elapsed = now - burst.startTime;
    const frameDur = 48; // crisp ~20fps stop-motion splash frames
    const totalFrames = 5;
    const frame = Math.floor(elapsed / frameDur);

    if (frame >= totalFrames) {
      hideBurst();
      return;
    }
    // Only write SVG attributes when the stop-motion frame actually advances!
    if (frame === burst.lastFrame) return;
    burst.lastFrame = frame;

    const t = (frame + 1) / totalFrames;
    const spread = 1 + t * 0.46;
    const scale = Math.max(0.24, (1.15 - t * 0.78));
    const op = frame === totalFrames - 1 ? "0.35" : "0.95";

    for (let idx = 0; idx < burstSplats.length; idx++) {
      const splat = burstSplats[idx];
      const baseAngle = (idx / burstSplats.length) * Math.PI * 2 + burst.seed * 0.13;
      const angle = baseAngle + Math.sin(idx * 3.7 + burst.seed) * 0.24;
      const reach = spread + (idx % 3) * 0.16 * t;
      const px = burst.x + Math.cos(angle) * (burst.rx * reach + 10 + t * 24);
      const py = burst.y + Math.sin(angle) * (burst.ry * reach + 8 + t * 22);
      const s = scale * (0.7 + (idx % 4) * 0.22);
      const deg = (angle * 180) / Math.PI;
      splat.setAttribute("transform", `translate(${fixed(px)} ${fixed(py)}) rotate(${fixed(deg)}) scale(${s.toFixed(2)})`);
      splat.style.opacity = op;
    }

    for (let idx = 0; idx < burstStreaks.length; idx++) {
      const streak = burstStreaks[idx];
      if (frame >= 3) {
        streak.style.opacity = "0";
        continue;
      }
      const angle = (idx / burstStreaks.length) * Math.PI * 2 + 0.4 + burst.seed * 0.1;
      const inner = 0.86 + t * 0.22;
      const outer = inner + 0.34 + t * 0.26;
      const x1 = burst.x + Math.cos(angle) * (burst.rx * inner + 6);
      const y1 = burst.y + Math.sin(angle) * (burst.ry * inner + 6);
      const x2 = burst.x + Math.cos(angle) * (burst.rx * outer + 26);
      const y2 = burst.y + Math.sin(angle) * (burst.ry * outer + 22);
      const mx = (x1 + x2) * 0.5 + Math.cos(angle + 1.57) * (7 - frame * 2);
      const my = (y1 + y2) * 0.5 + Math.sin(angle + 1.57) * (7 - frame * 2);
      streak.setAttribute("d", `M${fixed(x1)} ${fixed(y1)} Q${fixed(mx)} ${fixed(my)} ${fixed(x2)} ${fixed(y2)}`);
      streak.setAttribute("stroke-width", fixed(Math.max(1.8, 4.8 - frame * 1.3)));
      streak.style.opacity = String(0.9 - frame * 0.22);
    }
  }

  function applyStationClasses(landedIdx: number, sy: number, now: number) {
    if (landedIdx === currentStation) return;

    const prevStation = currentStation;
    currentStation = landedIdx;

    // Takeoff splash when leaving a landed slot
    if (prevStation >= 0 && landedIdx === -1) {
      triggerBurst(prevStation, sy, now, 0.72);
    }

    // Landing splash + stop-motion stamp impact
    if (landedIdx >= 0 && landedIdx !== lastLanded) {
      const targetEl = stations[landedIdx];
      triggerBurst(landedIdx, sy, now, landedIdx === 0 ? 0.65 : 1);
      lastLanded = landedIdx;
      window.clearTimeout(stampTimeout);
      for (let i = 0; i < stations.length; i++) stations[i].classList.remove("is-stamped");
      targetEl.classList.add("is-stamped");
      stampTimeout = window.setTimeout(() => {
        targetEl.classList.remove("is-stamped");
      }, 240);
    }

    for (let idx = 0; idx < stations.length; idx++) {
      const el = stations[idx];
      if (idx === 0) {
        el.classList.toggle("is-hollow", landedIdx !== 0);
      } else {
        const isFilled = idx === landedIdx;
        el.classList.toggle("is-filled", isFilled);
        el.classList.toggle("is-hollow", !isFilled);
      }
    }
  }

  function clear() {
    window.removeEventListener("resize", onResize);
    window.clearTimeout(stampTimeout);
    doc.classList.remove("has-morph-journey");
    blob.hidden = true;
    hideTrail();
    hideBurst();
    for (let i = 0; i < stations.length; i++) {
      stations[i].classList.remove("is-hollow", "is-filled", "is-stamped");
    }
    currentStation = 0;
    lastLanded = 0;
  }

  function getSlotProgress(slotIdx: number, sy: number, vh: number): number {
    const slot = slots[slotIdx];
    const kind = slot.dataset.morphSlot;
    const rect = getStationRect(slotIdx + 1, sy);
    if (rect.w <= 0 || rect.h <= 0) return 0;

    if (kind === "tunnel-btn" && tunnelRunway) {
      const rr = tunnelRunway.getBoundingClientRect();
      if (rr.top > vh * 0.45) return 0;
      const travel = Math.max(1, tunnelRunway.offsetHeight - vh);
      const tunnelP = clamp(-rr.top / travel);
      const enterP = clamp((vh * 0.45 - rr.top) / (vh * 0.45));
      return clamp(enterP * 0.55 + clamp(tunnelP / 0.22) * 0.45);
    }

    const centerY = rect.top + rect.h * 0.5;
    const vy = centerY / vh;
    const startY = kind === "card" || kind === "layer" ? 0.96 : 0.92;
    const landY = kind === "card" || kind === "layer" ? 0.56 : 0.54;
    return clamp((startY - vy) / (startY - landY));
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
      for (let i = 0; i < slots.length; i++) slots[i].classList.add("is-hollow");
      geomDirty = true;
    }

    if (geomDirty) measureAll();

    // Update active splash burst (cheap early-exit if frame unchanged)
    renderBurst(now);

    const sy = window.scrollY;
    // Fast idle exit: if user isn't scrolling and ink is landed (not mid-air), skip all work!
    if (sy === lastScrollY && currentStation >= 0 && !burst.active) {
      return;
    }
    lastScrollY = sy;

    const vh = window.innerHeight;
    const vw = window.innerWidth;

    let landedIdx = 0;
    let flightFrom = -1;
    let flightTo = -1;
    let rawProgress = 0;

    for (let i = slots.length - 1; i >= 0; i--) {
      const p = getSlotProgress(i, sy, vh);
      if (p >= 0.97) {
        landedIdx = i + 1;
        break;
      }
      if (p > 0.03) {
        landedIdx = -1;
        flightFrom = i;
        flightTo = i + 1;
        rawProgress = p;
        break;
      }
    }

    applyStationClasses(landedIdx, sy, now);

    if (landedIdx >= 0 || flightFrom < 0 || flightTo < 0) {
      if (!blob.hidden) blob.hidden = true;
      activeFlightTo = -1;
      hideTrail();
      return;
    }

    // Smooth 60fps trajectory coupled with crisp stop-motion shape boil & ink droplets!
    if (activeFlightTo !== flightTo) {
      activeFlightTo = flightTo;
      smoothFlightP = rawProgress;
    } else {
      smoothFlightP = mix(smoothFlightP, rawProgress, 0.32);
    }
    const p = clamp(smoothFlightP);

    const fromRaw = getStationRect(flightFrom, sy);
    const toRaw = getStationRect(flightTo, sy);

    const fromCx = fromRaw.left + fromRaw.w * 0.5;
    const fromCy = Math.max(-18, Math.min(vh + 28, fromRaw.top + fromRaw.h * 0.5));
    const toCx = toRaw.left + toRaw.w * 0.5;
    const toCy = Math.max(-18, Math.min(vh + 28, toRaw.top + toRaw.h * 0.5));

    const sideDir = flightTo % 2 === 1 ? 1 : -1;
    const flank = Math.min(vw * 0.16, 150) * sideDir;
    const jumpLift = Math.min(180, Math.max(76, Math.abs(toCy - fromCy) * 0.32));

    const arcPoint = (t: number) => {
      const ct = clamp(t);
      const x = cubic(fromCx, fromCx + flank, toCx + flank * 0.6, toCx, ct);
      const baseY = cubic(fromCy, fromCy - jumpLift * 0.65, toCy - jumpLift, toCy, ct);
      const hop = Math.sin(ct * Math.PI) * jumpLift * 0.44;
      return { x, y: baseY - hop };
    };

    const pos = arcPoint(p);
    const ahead = arcPoint(Math.min(1, p + 0.06));
    const behind = arcPoint(Math.max(0, p - 0.06));
    const angleRad = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    const angleDeg = (angleRad * 180) / Math.PI;

    // Stepped stop-motion boil clock (~12fps) for organic ink silhouettes & droplet scatter
    const boilTick = Math.floor(now / 82);
    const stepIdx = Math.floor(p * 12);
    const swell = Math.sin(p * Math.PI);
    const blobCore = 56 + (flightTo % 2) * 14;
    const targetW = mix(fromRaw.w, toRaw.w, p);
    const targetH = mix(fromRaw.h, toRaw.h, p);
    const curW = mix(targetW, Math.min(Math.max(blobCore, targetW * 0.45), 96), swell * 0.88);
    const curH = mix(targetH, Math.min(Math.max(blobCore * 0.86, targetH * 0.45), 82), swell * 0.88);

    // GPU-only scale from base 100x100px blob (ZERO width/height layout reflow!)
    const sx = (curW / 100) * (1 + swell * 0.22);
    const syScale = (curH / 100) * (1 - swell * 0.16);
    const boilWobble = ((boilTick % 3) - 1) * 2.6;

    if (blob.hidden) blob.hidden = false;
    blob.style.transform = `translate3d(${fixed(pos.x)}px, ${fixed(pos.y)}px, 0) translate(-50%, -50%) rotate(${fixed(angleDeg * swell * 0.45 + boilWobble)}deg) scale(${sx.toFixed(3)}, ${syScale.toFixed(3)})`;

    // Only swap organic border-radius on discrete stop-motion ticks
    if (boilTick !== lastBoilTick) {
      lastBoilTick = boilTick;
      const shape = BLOB_SHAPES[(stepIdx + boilTick) % BLOB_SHAPES.length];
      blob.style.borderRadius = swell > 0.3 ? shape : `${fixed(mix(fromRaw.radius, toRaw.radius, p))}px`;
    }

    // Trailing organic ink droplets ("nyiprat") positioned via GPU transform
    trailVisible = true;
    const perpX = -Math.sin(angleRad);
    const perpY = Math.cos(angleRad);

    for (let idx = 0; idx < trailDrops.length; idx++) {
      const drop = trailDrops[idx];
      const tp = p - 0.058 * (idx + 1);
      if (tp <= 0.01) {
        drop.style.opacity = "0";
        continue;
      }
      const pt = arcPoint(tp);
      const scatterSign = idx % 2 === 0 ? 1 : -1;
      const scatter = scatterSign * (8 + (idx % 3) * 10 + ((boilTick + idx) % 3) * 3.5) * swell;
      const dx = pt.x + perpX * scatter;
      const dy = pt.y + perpY * scatter;
      const sc = Math.max(0.32, (1.18 - idx * 0.12) * (0.55 + swell * 0.65));
      drop.setAttribute("transform", `translate(${fixed(dx)} ${fixed(dy)}) rotate(${fixed(angleDeg + scatterSign * 18)}) scale(${sc.toFixed(2)})`);
      drop.style.opacity = String(clamp(swell * 1.25 - idx * 0.08, 0.16, 0.94));
    }
  }

  return { render, clear };
}
