import { navigate } from "astro:transitions/client";

let transitionBusy = false;

export function runCurtainNavigation(href: string, bg: string, accent = "#d4f86b") {
  if (transitionBusy) return;
  const stage = document.getElementById("project-transition-stage");
  if (!stage) {
    navigate(href);
    return;
  }

  transitionBusy = true;
  stage.innerHTML = "";
  stage.style.setProperty("--pt-bg", bg);
  stage.style.setProperty("--pt-accent", accent);
  stage.className = "project-transition-stage is-curtain is-entering";

  requestAnimationFrame(() => {
    stage.classList.add("is-covered");
  });

  window.setTimeout(() => {
    navigate(href);
  }, 340);
}

export function finishProjectTransition() {
  const stage = document.getElementById("project-transition-stage");
  transitionBusy = false;
  if (!stage || !stage.classList.contains("is-entering")) return;

  // Hold briefly so the new page paints cleanly, then reveal
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      stage.classList.add("is-revealing");
      window.setTimeout(() => {
        stage.className = "project-transition-stage";
        stage.innerHTML = "";
      }, 460);
    });
  });
}

export function initProjectTransitions(
  reducedMotion: MediaQueryList,
  signal: AbortSignal
) {
  finishProjectTransition();

  // 1. Overview card -> Detail FLIP expansion + neighbor displacement (Lusion-style)
  const workGrid = document.getElementById("work-grid");
  const cards = Array.from(document.querySelectorAll<HTMLAnchorElement>("[data-project-card]"));

  cards.forEach(card => {
    card.addEventListener(
      "click",
      e => {
        if (
          e.defaultPrevented ||
          e.metaKey ||
          e.ctrlKey ||
          e.shiftKey ||
          e.altKey ||
          e.button !== 0 ||
          reducedMotion.matches
        ) {
          return;
        }

        const href = card.getAttribute("href");
        const media = card.querySelector<HTMLElement>(".project-media");
        const stage = document.getElementById("project-transition-stage");
        if (!href || !media || !stage) return;

        e.preventDefault();
        if (transitionBusy) return;
        transitionBusy = true;

        const rect = media.getBoundingClientRect();
        const bg = card.dataset.projectBg || "#0f1613";
        const accent = card.dataset.projectAccent || "#d4f86b";

        // Displace neighboring cards outward
        card.classList.add("is-clicked");
        workGrid?.classList.add("is-transitioning-out");

        // Build fixed FLIP clone of the clicked media card
        stage.innerHTML = "";
        stage.style.setProperty("--pt-bg", bg);
        stage.style.setProperty("--pt-accent", accent);
        stage.className = "project-transition-stage is-entering";

        const clone = document.createElement("div");
        clone.className = "pt-clone";
        clone.style.left = `${rect.left}px`;
        clone.style.top = `${rect.top}px`;
        clone.style.width = `${rect.width}px`;
        clone.style.height = `${rect.height}px`;
        clone.style.background = getComputedStyle(media).background;

        const img = media.querySelector<HTMLImageElement>("img");
        if (img) {
          const imgClone = document.createElement("img");
          imgClone.src = img.currentSrc || img.src;
          imgClone.alt = "";
          clone.appendChild(imgClone);
        }

        const wash = document.createElement("div");
        wash.className = "pt-wash";
        stage.appendChild(wash);
        stage.appendChild(clone);

        // Trigger FLIP expansion to full viewport + theme color wash
        requestAnimationFrame(() => {
          stage.classList.add("is-expanding");
        });

        window.setTimeout(() => {
          navigate(href);
        }, 480);
      },
      { signal }
    );
  });

  // 2. Header "← Kembali" smooth reverse curtain back to light ground
  const backBtn = document.querySelector<HTMLAnchorElement>("[data-case-back]");
  backBtn?.addEventListener(
    "click",
    e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || reducedMotion.matches) return;
      const href = backBtn.getAttribute("href");
      if (!href) return;
      e.preventDefault();
      runCurtainNavigation(href, "#eff1ec", "#1d5b44");
    },
    { signal }
  );

  // 3. Direct click on Next Project drawer
  const nextLink = document.querySelector<HTMLAnchorElement>("[data-next-link]");
  nextLink?.addEventListener(
    "click",
    e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0 || reducedMotion.matches) return;
      const href = nextLink.getAttribute("href");
      if (!href) return;
      e.preventDefault();
      runCurtainNavigation(href, nextLink.dataset.projectBg || "#0f1613", nextLink.dataset.projectAccent || "#d4f86b");
    },
    { signal }
  );
}
