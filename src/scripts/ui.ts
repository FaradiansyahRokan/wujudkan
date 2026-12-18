import { SERVICES, STUDIO_CONTACT } from "../data/studio";
import { studioAudio } from "./audio";

export interface UIController {
  openBrief: (preset?: string) => void;
  destroy: () => void;
}

export function initUI(scrollToTop: () => void): UIController {
  const ac = new AbortController();
  const { signal } = ac;

  // Audio ambient toggle
  const audioBtn = document.getElementById("audio-toggle");
  const syncAudioBtn = (on: boolean) => {
    audioBtn?.classList.toggle("is-playing", on);
    audioBtn?.setAttribute("aria-pressed", String(on));
    audioBtn?.setAttribute("aria-label", on ? "Matikan suara ambient" : "Aktifkan suara ambient");
  };
  syncAudioBtn(studioAudio.isOn());
  audioBtn?.addEventListener(
    "click",
    () => {
      syncAudioBtn(studioAudio.toggle());
    },
    { signal }
  );

  // Live Jakarta WIB studio clock
  const timeNodes = [...document.querySelectorAll<HTMLElement>("[data-jkt-time]")];
  const jktFmt = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const syncClock = () => {
    const label = `${jktFmt.format(new Date()).replace(".", ":")} WIB`;
    timeNodes.forEach(node => {
      node.textContent = label;
    });
  };
  syncClock();
  const clockTimer = window.setInterval(syncClock, 30_000);

  // Subtle tactile chime on pill buttons & interactive triggers when audio is enabled
  document
    .querySelectorAll<HTMLElement>(".pill, .service-trigger, .faq-trigger, .step-pill, .project-card, .glance-cta")
    .forEach(el => {
      el.addEventListener("pointerenter", () => studioAudio.playTick(540), { signal });
    });

  // Minimal Editorial Capabilities Index + Sticky Spec Card
  const serviceItems = [...document.querySelectorAll<HTMLElement>("[data-service-item]")];
  const spNum = document.getElementById("sp-num");
  const spTimeline = document.getElementById("sp-timeline");
  const spTitle = document.getElementById("sp-title");
  const spDesc = document.getElementById("sp-desc");
  const spDeliverables = document.getElementById("sp-deliverables");
  const spImpact = document.getElementById("sp-impact");
  const spCta = document.getElementById("sp-cta") as HTMLButtonElement | null;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  let activeServiceIdx = 0;

  const activateService = (idx: number, playSound = false) => {
    const svc = SERVICES[idx];
    if (!svc) return;
    if (playSound && idx !== activeServiceIdx) studioAudio.playTick(460);
    activeServiceIdx = idx;

    serviceItems.forEach((el, i) => {
      const open = i === idx;
      el.classList.toggle("is-open", open);
      el.querySelector(".service-trigger")?.setAttribute("aria-expanded", String(open));
    });

    if (spNum) spNum.textContent = `${svc.num} / 0${SERVICES.length}`;
    if (spTimeline) spTimeline.textContent = svc.timeline;
    if (spTitle) spTitle.textContent = svc.title;
    if (spDesc) spDesc.textContent = svc.desc;
    if (spDeliverables) {
      spDeliverables.innerHTML = svc.deliverables.map(item => `<li>${item}</li>`).join("");
    }
    if (spImpact) spImpact.textContent = svc.impact;
    if (spCta) spCta.dataset.preset = svc.title;
  };

  serviceItems.forEach((item, idx) => {
    const trigger = item.querySelector<HTMLButtonElement>(".service-trigger");
    trigger?.addEventListener("click", () => activateService(idx, true), { signal });
    if (finePointer) {
      item.addEventListener("pointerenter", () => activateService(idx, false), { signal });
    }
  });

  // Expandable Buyer-Objection FAQ Accordion
  const faqItems = [...document.querySelectorAll<HTMLElement>("[data-faq-item]")];
  faqItems.forEach(item => {
    const trigger = item.querySelector<HTMLButtonElement>(".faq-trigger");
    trigger?.addEventListener(
      "click",
      () => {
        studioAudio.playTick(460);
        const willOpen = !item.classList.contains("is-open");
        faqItems.forEach(other => {
          other.classList.remove("is-open");
          other.querySelector(".faq-trigger")?.setAttribute("aria-expanded", "false");
        });
        if (willOpen) {
          item.classList.add("is-open");
          trigger.setAttribute("aria-expanded", "true");
        }
      },
      { signal }
    );
  });

  // Floating 3-card stacked menu
  const menuToggle = document.getElementById("menu-toggle");
  const menuLabel = document.getElementById("menu-label");
  const menuBackdrop = document.getElementById("menu-backdrop");

  const setMenuOpen = (open: boolean) => {
    document.body.classList.toggle("menu-open", open);
    menuToggle?.setAttribute("aria-expanded", String(open));
    if (menuLabel) menuLabel.textContent = open ? "Tutup" : "Menu";
  };

  menuToggle?.addEventListener(
    "click",
    () => {
      studioAudio.playTick(420);
      setMenuOpen(!document.body.classList.contains("menu-open"));
    },
    { signal }
  );
  menuBackdrop?.addEventListener("click", () => setMenuOpen(false), { signal });
  document.querySelectorAll("[data-menu-link]").forEach(link => {
    link.addEventListener("click", () => setMenuOpen(false), { signal });
  });
  window.addEventListener(
    "keydown",
    e => {
      if (e.key === "Escape") setMenuOpen(false);
    },
    { signal }
  );

  // Brief Awal dialog (WhatsApp + Email + Clipboard)
  const briefDialog = document.getElementById("brief") as HTMLDialogElement | null;
  const nameInput = document.getElementById("brief-name") as HTMLInputElement | null;
  const notes = document.getElementById("brief-notes") as HTMLTextAreaElement | null;
  const feedback = document.getElementById("feedback");
  const chips = [...document.querySelectorAll<HTMLButtonElement>("[data-chip]")];
  const selectedChips = new Set<string>();

  const syncChipUI = () => {
    chips.forEach(c => c.classList.toggle("is-selected", selectedChips.has(c.dataset.chip ?? "")));
  };

  chips.forEach(chip => {
    chip.addEventListener(
      "click",
      () => {
        studioAudio.playTick(480);
        const val = chip.dataset.chip ?? "";
        if (selectedChips.has(val)) selectedChips.delete(val);
        else selectedChips.add(val);
        syncChipUI();
      },
      { signal }
    );
  });

  const buildBriefMessage = () => {
    const sender = nameInput?.value.trim() ?? "";
    const scope = selectedChips.size ? [...selectedChips].join(", ") : "";
    const body = notes?.value.trim() ?? "";
    if (!scope && !body) return null;

    const lines = ["Halo tim Wujudkan,"];
    if (sender) lines.push(`Nama/Brand: ${sender}`);
    if (scope) lines.push(`Layanan: ${scope}`);
    if (body) lines.push(`\nBrief singkat:\n${body}`);
    return lines.join("\n");
  };

  const openBrief = (preset?: string) => {
    setMenuOpen(false);
    if (feedback) feedback.textContent = "";
    if (preset) {
      selectedChips.clear();
      selectedChips.add(preset);
      syncChipUI();
    }
    briefDialog?.showModal();
    const cursorEl = document.getElementById("cursor") as (HTMLElement & { showPopover?: () => void; hidePopover?: () => void }) | null;
    if (cursorEl && typeof cursorEl.showPopover === "function" && document.documentElement.classList.contains("has-custom-cursor")) {
      try {
        if (cursorEl.matches(":popover-open")) cursorEl.hidePopover?.();
        cursorEl.showPopover();
      } catch { /* ignore */ }
    }
  };

  document.querySelectorAll<HTMLElement>("[data-open-brief]").forEach(btn => {
    btn.addEventListener("click", () => openBrief(btn.dataset.preset), { signal });
  });

  document.getElementById("send-wa")?.addEventListener(
    "click",
    () => {
      const msg = buildBriefMessage();
      if (!msg) {
        if (feedback) feedback.textContent = "Pilih layanan atau tulis brief singkat dulu.";
        notes?.focus();
        return;
      }
      const url = `https://wa.me/${STUDIO_CONTACT.whatsapp}?text=${encodeURIComponent(msg)}`;
      window.open(url, "_blank", "noopener,noreferrer");
      if (feedback) feedback.textContent = "Membuka WhatsApp dengan brief siap kirim...";
    },
    { signal }
  );

  document.getElementById("send-email")?.addEventListener(
    "click",
    () => {
      const msg = buildBriefMessage();
      if (!msg) {
        if (feedback) feedback.textContent = "Pilih layanan atau tulis brief singkat dulu.";
        notes?.focus();
        return;
      }
      const subject = `Diskusi Proyek Wujudkan${selectedChips.size ? ` — ${[...selectedChips][0]}` : ""}`;
      window.location.href = `mailto:${STUDIO_CONTACT.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(msg)}`;
      if (feedback) feedback.textContent = "Membuka aplikasi email...";
    },
    { signal }
  );

  document.getElementById("copy-brief")?.addEventListener(
    "click",
    async () => {
      const msg = buildBriefMessage();
      if (!msg) {
        if (feedback) feedback.textContent = "Pilih layanan atau tulis brief singkat dulu.";
        notes?.focus();
        return;
      }
      try {
        await navigator.clipboard.writeText(msg);
        if (feedback) feedback.textContent = "Brief berhasil disalin ke clipboard.";
      } catch {
        notes?.select();
        if (feedback) feedback.textContent = "Tekan ⌘C / Ctrl+C untuk menyalin.";
      }
    },
    { signal }
  );

  document.getElementById("back-to-top")?.addEventListener("click", scrollToTop, { signal });

  return {
    openBrief,
    destroy: () => {
      window.clearInterval(clockTimer);
      setMenuOpen(false);
      ac.abort();
    }
  };
}
