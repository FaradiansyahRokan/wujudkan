const clamp = (v: number, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const fixed = (v: number) => v.toFixed(1);
const flightDuration = 630;
const smooth = (from: number, to: number, value: number) => {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

function cubic(a: number, b: number, c: number, d: number, t: number) {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
}

// Ink contours are held between poses while the center follows the scroll continuously.
const BLOB_SHAPES = [
  "66% 34% 48% 52% / 53% 66% 34% 47%",
  "49% 51% 63% 37% / 38% 57% 43% 62%",
  "58% 42% 34% 66% / 61% 49% 51% 39%",
  "42% 58% 55% 45% / 48% 36% 64% 52%",
  "51% 49% 67% 33% / 62% 55% 45% 38%",
  "64% 36% 41% 59% / 40% 62% 38% 60%"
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
  const trail = document.getElementById("bj-trail");
  const wake = document.getElementById("bj-wake");
  const wakeGlint = document.getElementById("bj-wake-glint");
  const trailDrops = Array.from(document.querySelectorAll<SVGPathElement>("#bj-trail .bj-drop"));
  const burstSplats = Array.from(document.querySelectorAll<SVGPathElement>("#bj-burst .bj-splat"));
  const burstStreaks = Array.from(document.querySelectorAll<SVGPathElement>("#bj-burst .bj-streak"));
  const originDot = document.querySelector<HTMLElement>(".site-header .wordmark-dot");
  const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-morph-slot]"));

  if (!rootEl || !blob || !originDot || !trail || !wake || !wakeGlint || !slots.length) return;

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
  let lastWakeTick = -1;
  let trailVisible = false;
  let flight: { from: number; to: number; startedAt: number; localOrigin: boolean } | null = null;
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
    lastWakeTick = -1;
    trail.setAttribute("opacity", "0");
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

  function resetJourney() {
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
    lastScrollY = -1;
    flight = null;
  }

  function clear() {
    window.removeEventListener("resize", onResize);
    resetJourney();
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
    const startY = kind === "card" || kind === "layer" ? 0.99 : 0.94;
    const landY = kind === "card" || kind === "layer" ? 0.44 : 0.42;
    return clamp((startY - vy) / (startY - landY));
  }

  function render(now: number) {
    if (reducedMotion.matches) {
      if (doc.classList.contains("has-morph-journey")) resetJourney();
      return;
    }

    if (doc.hasAttribute("data-brand-splash") ||
        menuToggle?.getAttribute("aria-expanded") === "true" ||
        document.querySelector("dialog[open]")) {
      blob.hidden = true;
      hideTrail();
      hideBurst();
      return;
    }

    if (!doc.classList.contains("has-morph-journey")) {
      doc.classList.add("has-morph-journey");
      for (const slot of slots) slot.classList.add("is-hollow");
      geomDirty = true;
    }

    if (geomDirty) measureAll();
    renderBurst(now);

    const sy = window.scrollY;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    if (sy === lastScrollY && !flight && !burst.active) return;
    lastScrollY = sy;

    if (flight) {
      const target = getStationRect(flight.to, sy);
      const offscreen = target.top + target.h < 0 || target.top > vh;
      if (now - flight.startedAt >= flightDuration || offscreen) {
        applyStationClasses(flight.to, sy, now);
        flight = null;
        blob.hidden = true;
        hideTrail();
      }
    }

    if (!flight) {
      // Scroll selects a station. Once launched, the clock owns the entire leap.
      let next = 0;
      for (let index = slots.length - 1; index >= 0; index--) {
        const threshold = index + 1 === currentStation ? .23 : .37;
        if (getSlotProgress(index, sy, vh) >= threshold) {
          next = index + 1;
          break;
        }
      }
      if (currentStation === next) return;

      const source = getStationRect(currentStation, sy);
      const target = getStationRect(next, sy);
      const sourceX = source.left + source.w * .5;
      const sourceY = source.top + source.h * .5;
      const targetX = target.left + target.w * .5;
      const targetY = target.top + target.h * .5;
      if (target.top + target.h < 0 || target.top > vh) {
        applyStationClasses(next, sy, now);
        return;
      }

      flight = {
        from: currentStation,
        to: next,
        startedAt: now,
        localOrigin: sourceY < 68 || sourceY > vh - 30 ||
          Math.hypot(sourceX - targetX, sourceY - targetY) > Math.min(vh * .42, 330)
      };
      applyStationClasses(-1, sy, now);
      lastWakeTick = -1;
      lastBoilTick = -1;
    }

    const {from: flightFrom, to: flightTo, startedAt, localOrigin: useLocalOrigin} = flight;
    const p = smooth(0, flightDuration, now - startedAt);
    const fromRaw = getStationRect(flightFrom, sy);
    const toRaw = getStationRect(flightTo, sy);
    const sourceX = fromRaw.left + fromRaw.w * .5;
    const sourceY = fromRaw.top + fromRaw.h * .5;
    const toCx = clamp(toRaw.left + toRaw.w * .5, 14, vw - 14);
    const toCy = clamp(toRaw.top + toRaw.h * .5, 18, vh - 18);

    // When sections are far apart, compose the leap near its next target.
    const sideDir = toCx > vw * .53 ? -1 : 1;
    const rise = Math.min(vh * .25, 215);
    const entryOffset = Math.min(vw * .18, 150);
    const fromCx = useLocalOrigin ? clamp(toCx + sideDir * entryOffset, 28, vw - 28) : sourceX;
    const fromCy = useLocalOrigin ? Math.max(104, toCy - rise) : clamp(sourceY, 74, vh - 18);
    const flank = Math.min(vw * .075, 64) * sideDir;
    const lift = Math.min(66, Math.max(25, Math.abs(toCy - fromCy) * .23));

    const arcPoint = (t: number) => {
      const ct = clamp(t);
      return {
        x: cubic(fromCx, clamp(fromCx + flank, 28, vw - 28), toCx + flank * .36, toCx, ct),
        y: cubic(fromCy, Math.max(78, fromCy - lift), Math.max(78, toCy - lift * 1.15), toCy, ct)
      };
    };

    const pos = arcPoint(p);
    const ahead = arcPoint(p + .035);
    const behind = arcPoint(p - .035);
    const heading = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    const angle = heading * 180 / Math.PI;
    const nx = -Math.sin(heading);
    const ny = Math.cos(heading);
    const boilTick = Math.floor(now / 83);
    const swell = Math.sin(Math.PI * p);
    const departure = smooth(.015, .27, p);
    const landing = smooth(.72, .97, p);
    const kind = stations[flightTo].dataset.morphSlot;
    const coreW = kind === "card" || kind === "layer" ? 74 : 53;
    const coreH = kind === "card" ? 61 : 45;
    const width = mix(mix(useLocalOrigin ? 12 : fromRaw.w, coreW, departure), toRaw.w, landing);
    const height = mix(mix(useLocalOrigin ? 12 : fromRaw.h, coreH, departure), toRaw.h, landing);
    const stretch = swell * (kind === "layer" ? .32 : .24);

    if (blob.hidden) blob.hidden = false;
    // Stroke stays aligned with the path in both scroll directions and relaxes into the slot.
    blob.style.transform = `translate3d(${fixed(pos.x)}px, ${fixed(pos.y)}px, 0) translate(-50%, -50%) rotate(${fixed(angle)}deg) scale(${(1 + stretch).toFixed(3)}, ${(1 - stretch * .54).toFixed(3)}) rotate(${fixed(-angle)}deg) scale(${(width / 100).toFixed(3)}, ${(height / 100).toFixed(3)})`;
    if (boilTick !== lastBoilTick) {
      lastBoilTick = boilTick;
      const shape = BLOB_SHAPES[(flightTo + boilTick) % BLOB_SHAPES.length];
      blob.style.borderRadius = swell > .43 ? shape : `${fixed(mix(fromRaw.radius, toRaw.radius, p))}px`;
      blob.style.setProperty("--bj-grain-x", `${(boilTick * 11) % 64}px`);
      blob.style.setProperty("--bj-grain-y", `${(boilTick * 19) % 64}px`);
    }

    // A tapered ribbon follows the actual curve, leaving separate drops after the tip.
    const wakeAmount = smooth(.04, .22, p) * (1 - smooth(.75, .92, p));
    if (wakeAmount <= .01) {
      hideTrail();
      return;
    }
    trailVisible = true;
    trail.setAttribute("opacity", wakeAmount.toFixed(3));
    const wakeTick = Math.floor(now / 48);
    if (wakeTick === lastWakeTick) return;
    lastWakeTick = wakeTick;

    const along = (delay: number) => arcPoint(p - delay);
    const middle = along(.065);
    const tail = along(.138);
    const side = Math.min(21, height * .35);
    const bend = Math.sin(boilTick * 2.2 + flightTo) * 7 * wakeAmount;
    const neck = side * .43;
    const tip = side * .13;
    const at = (point: {x: number; y: number}, offset = 0) =>
      `${fixed(point.x + nx * offset)} ${fixed(point.y + ny * offset)}`;
    wake.setAttribute("d", [
      `M${at(pos, side)}`,
      `Q${at(middle, neck + bend)} ${at(tail, tip)}`,
      `Q${at(along(.154), bend * .2)} ${at(tail, -tip)}`,
      `Q${at(middle, -neck + bend)} ${at(pos, -side)}Z`
    ].join(" "));
    wakeGlint.setAttribute("d", `M${at(along(.021), side * .36)} Q${at(middle, bend + neck * .48)} ${at(along(.119), tip)}`);

    trailDrops.forEach((drop, index) => {
      const lag = .157 + index * .025;
      const t = p - lag;
      if (t <= 0 || t >= 1) {
        drop.style.opacity = "0";
        return;
      }
      const point = arcPoint(t);
      const eddy = (index % 2 ? -1 : 1) * (4 + index * 1.8 + bend * .4) * swell;
      const scale = (.82 - index * .085) * (.64 + swell * .31);
      drop.setAttribute("transform", `translate(${at(point, eddy)}) rotate(${fixed(angle + eddy)}) scale(${scale.toFixed(2)})`);
      drop.style.opacity = (1 - index * .105).toFixed(2);
    });
  }

  return { render, clear };
}
