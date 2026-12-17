import { PROJECTS } from "../data/studio";

export interface UIController {
  openBrief: (preset?: string) => void;
}

export function initUI(scrollToTop: () => void): UIController {
  const menuToggle = document.getElementById("menu-toggle");
  const menuLabel = document.getElementById("menu-label");
  const menuBackdrop = document.getElementById("menu-backdrop");

  const setMenuOpen = (open: boolean) => {
    document.body.classList.toggle("menu-open", open);
    menuToggle?.setAttribute("aria-expanded", String(open));
    if (menuLabel) menuLabel.textContent = open ? "Tutup" : "Menu";
  };

  menuToggle?.addEventListener("click", () => {
    setMenuOpen(!document.body.classList.contains("menu-open"));
  });
  menuBackdrop?.addEventListener("click", () => setMenuOpen(false));
  document.querySelectorAll("[data-menu-link]").forEach(link => {
    link.addEventListener("click", () => setMenuOpen(false));
  });
  window.addEventListener("keydown", e => {
    if (e.key === "Escape") setMenuOpen(false);
  });

  const briefDialog = document.getElementById("brief") as HTMLDialogElement | null;
  const notes = document.getElementById("brief-notes") as HTMLTextAreaElement | null;
  const feedback = document.getElementById("feedback");
  const chips = [...document.querySelectorAll<HTMLButtonElement>("[data-chip]")];
  const selectedChips = new Set<string>();

  const syncChipUI = () => {
    chips.forEach(c => c.classList.toggle("is-selected", selectedChips.has(c.dataset.chip ?? "")));
  };

  chips.forEach(chip => {
    chip.addEventListener("click", () => {
      const val = chip.dataset.chip ?? "";
      if (selectedChips.has(val)) selectedChips.delete(val);
      else selectedChips.add(val);
      syncChipUI();
    });
  });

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
    btn.addEventListener("click", () => openBrief(btn.dataset.preset));
  });

  document.getElementById("copy-brief")?.addEventListener("click", async () => {
    const scope = selectedChips.size ? `[${[...selectedChips].join(", ")}]\n` : "";
    const text = (scope + (notes?.value.trim() ?? "")).trim();
    if (!text) {
      if (feedback) feedback.textContent = "Pilih layanan atau tulis brief singkat dulu.";
      notes?.focus();
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      if (feedback) feedback.textContent = "Brief berhasil disalin ke clipboard.";
    } catch {
      notes?.select();
      if (feedback) feedback.textContent = "Tekan ⌘C / Ctrl+C untuk menyalin.";
    }
  });

  // Case-study quick-view dialog
  const caseDialog = document.getElementById("case-dialog") as HTMLDialogElement | null;
  const caseKicker = document.getElementById("case-kicker");
  const caseTitle = document.getElementById("case-title");
  const caseSummary = document.getElementById("case-summary");
  const caseHighlights = document.getElementById("case-highlights");
  let activeCasePreset = "";

  document.querySelectorAll<HTMLElement>("[data-case]").forEach(btn => {
    btn.addEventListener("click", () => {
      const item = PROJECTS[Number(btn.dataset.case)];
      if (!item) return;
      if (caseKicker) caseKicker.textContent = item.tags;
      if (caseTitle) caseTitle.textContent = item.title;
      if (caseSummary) caseSummary.textContent = item.summary;
      if (caseHighlights) {
        caseHighlights.innerHTML = item.stats
          .map(([val, lbl]) => `<div class="case-stat"><b>${val}</b><span>${lbl}</span></div>`)
          .join("");
      }
      activeCasePreset = item.preset;
      caseDialog?.showModal();
    });
  });

  document.getElementById("case-cta")?.addEventListener("click", () => {
    caseDialog?.close();
    openBrief(activeCasePreset);
  });

  document.getElementById("back-to-top")?.addEventListener("click", scrollToTop);

  return { openBrief };
}
