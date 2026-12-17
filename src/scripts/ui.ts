import { STUDIO_CONTACT } from "../data/studio";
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

  // Subtle tactile chime on pill buttons when audio is enabled
  document.querySelectorAll<HTMLElement>(".pill, .service-arrow, .step-pill, .project-card").forEach(el => {
    el.addEventListener("pointerenter", () => studioAudio.playTick(540), { signal });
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
      setMenuOpen(false);
      ac.abort();
    }
  };
}
