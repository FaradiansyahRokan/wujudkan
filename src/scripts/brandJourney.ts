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

interface StationRect {
  top: number;
  left: number;
  w: number;
  h: number;
  radius: string;
}

interface Flight {
  from: StationRect;
  to: number;
  startedAt: number;
  duration: number;
  fromX: number;
  fromY: number;
  offscreenStart: boolean;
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
  const caustic = document.getElementById("bj-water-caustic");
  const pencil = document.getElementById("bj-water-pencil");
  const trailDrops = Array.from(document.querySelectorAll<SVGPathElement>("#bj-trail .bj-drop"));
  const burstSplats = Array.from(document.querySelectorAll<SVGPathElement>("#bj-burst .bj-splat"));
  const burstStreaks = Array.from(document.querySelectorAll<SVGPathElement>("#bj-burst .bj-streak"));
  const originDot = document.querySelector<HTMLElement>(".site-header .wordmark-dot");
  const slots = Array.from(document.querySelectorAll<HTMLElement>("[data-morph-slot]"));

  if (!rootEl || !blob || !originDot || !trail || !wake || !wakeGlint || !caustic || !pencil || !slots.length) return;

  const doc = document.documentElement;
  const menuToggle = document.getElementById("menu-toggle");
  const tunnelRunway = document.getElementById("tunnel-runway");

  // Station 0 = header wordmark-dot, stations 1..N = page morph slots
  const stations: HTMLElement[] = [originDot, ...slots];

  interface CachedStation {
    docTop: number;
    left: number;
    w: number;
    h: number;
    radius: string;
    sticky: boolean;
  }
  let cache: CachedStation[] = [];
  let tunnelCache = { docTop: 0, height: 1 };
  let cacheDirty = true;

  let currentStation = 0; // -1 when mid-air
  let lastLanded = 0;
  let lastScrollY = -1;
  let lastWakeTick = -1;
  let trailVisible = false;
  let flight: Flight | null = null;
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

  function measureCache() {
    const sy = window.scrollY;
    cache = stations.map((el, idx) => {
      const b = el.getBoundingClientRect();
      const kind = el.dataset.morphSlot;
      const sticky = kind === "service-btn" || kind === "tunnel-btn";
      return {
        docTop: idx === 0 ? b.top : b.top + sy,
        left: b.left,
        w: b.width,
        h: b.height,
        radius: getComputedStyle(el).borderRadius,
        sticky
      };
    });
    if (tunnelRunway) {
      const tr = tunnelRunway.getBoundingClientRect();
      tunnelCache = { docTop: tr.top + sy, height: Math.max(1, tunnelRunway.offsetHeight) };
    }
    cacheDirty = false;
  }

  const onResize = () => {
    cacheDirty = true;
    lastScrollY = -1;
  };
  window.addEventListener("resize", onResize, { passive: true });

  function getStationRect(index: number, _readRadius = false): StationRect {
    if (cacheDirty) measureCache();
    const c = cache[index];
    if (index === 0 && c) {
      return { top: c.docTop, left: c.left, w: c.w, h: c.h, radius: c.radius };
    }
    if (!c || c.sticky) {
      const bounds = stations[index].getBoundingClientRect();
      return {
        top: bounds.top,
        left: bounds.left,
        w: bounds.width,
        h: bounds.height,
        radius: c ? c.radius : getComputedStyle(stations[index]).borderRadius
      };
    }
    return {
      top: c.docTop - window.scrollY,
      left: c.left,
      w: c.w,
      h: c.h,
      radius: c.radius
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

  function triggerBurst(idx: number, now: number, intensity = 1) {
    const r = getStationRect(idx);
    if (r.w <= 0 || r.h <= 0 || r.top + r.h < 0 || r.top > innerHeight) return;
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

  function applyStationClasses(landedIdx: number, now: number) {
    if (landedIdx === currentStation) return;

    const prevStation = currentStation;
    currentStation = landedIdx;

    // Takeoff splash when leaving a landed slot
    if (prevStation >= 0 && landedIdx === -1) {
      triggerBurst(prevStation, now, 0.72);
    }

    // Landing splash + stop-motion stamp impact
    if (landedIdx >= 0 && landedIdx !== lastLanded) {
      const targetEl = stations[landedIdx];
      triggerBurst(landedIdx, now, landedIdx === 0 ? 0.65 : 1);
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

  function getSlotProgress(slotIdx: number, vh: number): number {
    const slot = slots[slotIdx];
    const kind = slot.dataset.morphSlot;
    const rect = getStationRect(slotIdx + 1);
    if (rect.w <= 0 || rect.h <= 0) return 0;

    if (kind === "tunnel-btn" && tunnelRunway) {
      if (cacheDirty) measureCache();
      const rrTop = tunnelCache.docTop - window.scrollY;
      if (rrTop > vh * 0.45) return 0;
      const travel = Math.max(1, tunnelCache.height - vh);
      const tunnelP = clamp(-rrTop / travel);
      const enterP = clamp((vh * 0.45 - rrTop) / (vh * 0.45));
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
    }

    renderBurst(now);

    const sy = window.scrollY;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    if (sy === lastScrollY && !flight && !burst.active) return;
    lastScrollY = sy;

    if (flight) {
      const target = getStationRect(flight.to);
      const offscreen = target.top + target.h < 0 || target.top > vh;
      if (now - flight.startedAt > flight.duration + 35 || offscreen) {
        applyStationClasses(flight.to, now);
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
        if (getSlotProgress(index, vh) >= threshold) {
          next = index + 1;
          break;
        }
      }
      if (currentStation === next) return;

      const source = getStationRect(currentStation, true);
      const target = getStationRect(next);
      const sourceX = source.left + source.w * .5;
      const sourceY = source.top + source.h * .5;
      const targetX = target.left + target.w * .5;
      const targetY = target.top + target.h * .5;
      if (target.top + target.h < 0 || target.top > vh) {
        applyStationClasses(next, now);
        return;
      }

      const offscreenStart = source.top + source.h < 0 || source.top > vh;
      const fromX = offscreenStart ? clamp(mix(sourceX, targetX, .46), 24, vw - 24) : sourceX;
      const fromY = offscreenStart ? (sourceY < targetY ? -14 : vh + 14) : sourceY;
      flight = {
        from: source,
        to: next,
        startedAt: now,
        duration: flightDuration + Math.min(185, Math.hypot(fromX - targetX, fromY - targetY) * .24),
        fromX,
        fromY,
        offscreenStart
      };
      applyStationClasses(-1, now);
      lastWakeTick = -1;
    }

    const {from, to: flightTo, startedAt, duration, fromX, fromY, offscreenStart} = flight;
    const time = Math.min(duration, now - startedAt);
    const held = time > duration * .84 ? time : Math.floor(time / 58) * 58;
    const p = smooth(0, duration, held);
    const target = getStationRect(flightTo, true);
    const toX = target.left + target.w * .5;
    const toY = target.top + target.h * .5;
    const deltaX = toX - fromX;
    const deltaY = toY - fromY;
    const drift = Math.min(86, Math.hypot(deltaX, deltaY) * .28);
    const side = deltaX > 18 ? -1 : 1;
    const arcPoint = (progress: number) => {
      const t = clamp(progress);
      return {
        x: cubic(fromX, fromX + drift * side, toX + drift * side, toX, t),
        y: cubic(fromY, fromY + deltaY * .22, toY - deltaY * .35, toY, t)
      };
    };

    const departure = offscreenStart ? 1 : smooth(.015, .22, p);
    const landing = smooth(.78, 1, p);
    const surfaceOpacity = Math.max(1 - departure, landing);
    blob.hidden = surfaceOpacity < .01;
    if (!blob.hidden) {
      const atTarget = p >= .78;
      const rect = atTarget ? target : from;
      const width = atTarget ? mix(Math.min(rect.w, 65), rect.w, landing) : rect.w * mix(1, .42, departure);
      const height = atTarget ? mix(Math.min(rect.h, 42), rect.h, landing) : rect.h * mix(1, .42, departure);
      const center = arcPoint(p);
      blob.style.borderRadius = rect.radius;
      blob.style.opacity = surfaceOpacity.toFixed(3);
      blob.style.transform = `translate3d(${fixed(center.x)}px, ${fixed(center.y)}px, 0) translate(-50%, -50%) scale3d(${(width / 100).toFixed(3)}, ${(height / 100).toFixed(3)}, 1)`;
    }

    const wakeAmount = smooth(0, .14, p) * (1 - smooth(.74, .97, p));
    if (wakeAmount <= .01) {
      hideTrail();
      return;
    }
    trailVisible = true;
    trail.setAttribute("opacity", wakeAmount.toFixed(3));
    const wakeTick = Math.floor(time / 58);
    if (wakeTick === lastWakeTick) return;
    lastWakeTick = wakeTick;

    const pos = arcPoint(p);
    const ahead = arcPoint(p + .035);
    const behind = arcPoint(p - .035);
    const heading = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    const tangentX = Math.cos(heading);
    const tangentY = Math.sin(heading);
    const nx = -tangentY;
    const ny = tangentX;
    const swell = Math.sin(p * Math.PI);
    const wobble = Math.sin(wakeTick * 1.9 + flightTo);
    const length = 19 + 15 * swell;
    const width = 10 + 11 * swell;
    const bend = wobble * 7;
    const along = (delay: number) => arcPoint(p - delay);
    const middle = along(.105);
    const past = along(.235);
    const extra = Math.max(0, 63 - Math.hypot(pos.x - past.x, pos.y - past.y)) * swell;
    const tail = {x: past.x - tangentX * extra, y: past.y - tangentY * extra};
    const at = (point: {x: number; y: number}, normal = 0, tangent = 0) =>
      `${fixed(point.x + nx * normal + tangentX * tangent)} ${fixed(point.y + ny * normal + tangentY * tangent)}`;

    // The belly, neck, and tail share a contour so there is no join between them.
    wake.setAttribute("d", [
      `M${at(pos, width * .08, length)}`,
      `C${at(pos, width * .66, length * .99)} ${at(pos, width * (1.24 + wobble * .12), length * .46)} ${at(pos, width, -length * .12)}`,
      `C${at(pos, width * .64, -length * .72)} ${at(middle, width * .2 + bend)} ${at(tail, 2 + bend * .35)}`,
      `Q${at(tail, bend * .32, -5)} ${at(tail, -1 + bend * .35)}`,
      `C${at(middle, -width * .19 + bend)} ${at(pos, -width * .69, -length * .65)} ${at(pos, -width * 1.04, -length * .12)}`,
      `C${at(pos, -width * (1.14 - wobble * .09), length * .43)} ${at(pos, -width * .74, length * .92)} ${at(pos, width * .08, length)}Z`
    ].join(" "));
    wakeGlint.setAttribute("d", [
      `M${at(pos, width * .67, length * .11)}`,
      `Q${at(pos, width * .39, -length * .62)} ${at(middle, width * .08 + bend * .6)}`,
      `Q${at(along(.176), bend * .45)} ${at(tail, bend * .3, 6)}`
    ].join(" "));
    caustic.setAttribute("d", [
      `M${at(pos, -width * .68, -length * .03)}`,
      `C${at(pos, -width * .85, length * .32)} ${at(pos, -width * .51, length * .74)} ${at(pos, -width * .13, length * .83)}`
    ].join(" "));
    pencil.setAttribute("d", [
      `M${at(pos, -width * .88, length * .33)}`,
      `Q${at(pos, -width * 1.08, -length * .16)} ${at(middle, -width * .18 + bend)}`,
      `Q${at(along(.19), bend * .28)} ${at(tail, bend * .34, 4)}`,
      `M${at(pos, width * .76, length * .4)} q${fixed(nx * 4)} ${fixed(ny * 4)} ${fixed(-tangentX * 11)} ${fixed(-tangentY * 11)}`
    ].join(" "));

    trailDrops.forEach((drop, index) => {
      const lag = .256 + index * .025;
      const t = p - lag;
      if (t <= 0 || t >= 1) {
        drop.style.opacity = "0";
        return;
      }
      const offset = 10 + index * 4.4;
      const sample = arcPoint(t);
      const point = {x: sample.x - tangentX * (extra + offset), y: sample.y - tangentY * (extra + offset)};
      const eddy = (index % 2 ? -1 : 1) * (4 + index * 2 + bend * .4) * swell;
      const scale = (.68 - index * .071) * (.58 + swell * .35);
      drop.setAttribute("transform", `translate(${at(point, eddy)}) rotate(${fixed(heading * 180 / Math.PI + eddy)}) scale(${scale.toFixed(2)})`);
      drop.style.opacity = (1 - index * .11).toFixed(2);
    });
  }

  return { render, clear };
}
