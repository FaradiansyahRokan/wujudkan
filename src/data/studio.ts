export interface MorphStory {
  rail: string;
  pillLabel: string;
  index: string;
  title: string;
  desc: string;
  status: string;
  win: string;
}

export interface ProjectCase {
  id: number;
  slug: string;
  title: string;
  year: string;
  client: string;
  role: string;
  tags: string;
  preset: string;
  mediaClass: string;
  mockVariant: "catalog" | "ops" | "saas" | "editorial";
  topLeft: string;
  topRight: string;
  headline: string;
  sub: string;
  summary: string;
  challenge: string;
  solution: string;
  deliverables: string[];
  stats: [string, string][];
}

export interface ServiceItem {
  num: string;
  title: string;
  desc: string;
}

export interface PillarItem {
  kicker: string;
  title: string;
  desc: string;
}

export const STUDIO_CONTACT = {
  email: "halo@wujudkan.id",
  whatsapp: "6281234567890",
  location: "Jakarta & Remote — Indonesia"
};

export const MORPH_STORIES: MorphStory[] = [
  {
    rail: "Fase 01 — Eksplorasi",
    pillLabel: "01 Eksplorasi",
    index: "01 / EKSPLORASI & ARAH",
    title: "Menyatukan ide menjadi struktur yang nyata.",
    desc: "Kami menerjemahkan proses bisnis yang rumit menjadi alur produk yang ringkas, mudah dipahami, dan langsung terasa manfaatnya sejak hari pertama.",
    status: "Memetakan alur pengguna & prioritas bisnis",
    win: "wujudkan.app / eksplorasi"
  },
  {
    rail: "Fase 02 — Arsitektur",
    pillLabel: "02 Arsitektur",
    index: "02 / SISTEM & ANTARMUKA",
    title: "Komponen presisi dengan gerak yang tenang.",
    desc: "Setiap tombol, tipografi, dan transisi dirancang dalam satu design system yang konsisten—membuat produk terasa matang di desktop maupun ponsel.",
    status: "Membangun design system & prototipe 60fps",
    win: "wujudkan.app / arsitektur-ui"
  },
  {
    rail: "Fase 03 — Peluncuran",
    pillLabel: "03 Peluncuran",
    index: "03 / PRODUK SIAP PAKAI",
    title: "Diluncurkan cepat, siap tumbuh bersama tim.",
    desc: "Dari website katalog hingga aplikasi internal dan SaaS, kami serahkan kode yang bersih, terukur, dan mudah dikembangkan lebih lanjut.",
    status: "Optimasi performa & siap dipakai pelanggan",
    win: "wujudkan.app / ruang-kerja"
  }
];

export const PROJECTS: ProjectCase[] = [
  {
    id: 0,
    slug: "ruang-rupa",
    title: "Ruang Rupa",
    year: "2026",
    client: "Ruang Rupa Living",
    role: "UI/UX, Motion & Frontend",
    tags: "KATALOG • WEB • PENGALAMAN PRODUK",
    preset: "Website katalog",
    mediaClass: "pm-1",
    mockVariant: "catalog",
    topLeft: "RUANGRUPA.ID",
    topRight: "KATALOG 2026",
    headline: "Furnitur kurasi untuk ruang modern.",
    sub: "120+ item · Filter material & dimensi real-time",
    summary:
      "Katalog furnitur editorial dengan filter material, dimensi, dan estimasi kustomisasi secara instan—dirancang agar calon pembeli dapat membandingkan ratusan produk tanpa halaman terasa berat.",
    challenge:
      "Katalog lama berbentuk PDF dan halaman statis lambat membuat calon klien arsitek maupun pemilik rumah kesulitan membandingkan dimensi, bahan kayu, dan ketersediaan stok.",
    solution:
      "Kami merancang katalog web bergaya editorial dengan pencarian instan berbasis klien, pratinjau proporsi ruang, serta alur permintaan penawaran langsung ke tim sales dalam dua klik.",
    deliverables: ["Arsitektur Informasi", "Design System Editorial", "Katalog Filter Instan", "Optimasi Core Web Vitals"],
    stats: [
      ["120+", "SKU Kurasi"],
      ["0.4 dtk", "Filter Instan"],
      ["+41%", "Permintaan Penawaran"]
    ]
  },
  {
    id: 1,
    slug: "alur-ops",
    title: "Alur Ops",
    year: "2026",
    client: "Alur Distribusi Nusantara",
    role: "Product Design & Web App",
    tags: "APLIKASI INTERNAL • LOGISTIK • SISTEM",
    preset: "Aplikasi internal",
    mediaClass: "pm-2",
    mockVariant: "ops",
    topLeft: "ALUR OPS",
    topRight: "OPERASIONAL TIM",
    headline: "Pantau pesanan & distribusi harian.",
    sub: "Satu ruang kerja untuk gudang, kurir, dan admin",
    summary:
      "Ruang kerja terpadu untuk memantau pesanan harian, status gudang, dan penugasan kurir secara real-time—menggantikan 5 spreadsheet terpisah menjadi satu alur cepat.",
    challenge:
      "Tim admin, gudang, dan pengiriman saling bergantung pada grup chat dan file spreadsheet terpisah sehingga status pengiriman sering terlambat diperbarui.",
    solution:
      "Kami membangun aplikasi internal ringan dengan papan status real-time, filter cepat per kota/kurir, dan log perubahan otomatis agar setiap divisi melihat kebenaran data yang sama.",
    deliverables: ["Riset Alur Operasional", "Dashboard Real-Time", "Role & Akses Tim", "Ekspor Laporan Harian"],
    stats: [
      ["3 Tim", "Tersinkron"],
      ["-62%", "Waktu Rekap"],
      ["99.9%", "Akurasi Stok"]
    ]
  },
  {
    id: 2,
    slug: "ritme",
    title: "Ritme",
    year: "2026",
    client: "Ritme Technologies",
    role: "SaaS Architecture & UI",
    tags: "SAAS • ANALITIK • BILLING",
    preset: "Pengembangan SaaS",
    mediaClass: "pm-3",
    mockVariant: "saas",
    topLeft: "RITME SAAS",
    topRight: "MRR +24.8%",
    headline: "Analitik langganan tanpa spreadsheet.",
    sub: "Retensi kohort, tagihan otomatis, dan laporan tim",
    summary:
      "Platform analitik langganan untuk bisnis digital: memantau MRR, churn kohort, dan penagihan otomatis dengan antarmuka dark-mode yang fokus dan ringan.",
    challenge:
      "Founder SaaS membutuhkan visibilitas instan terhadap pertumbuhan MRR, retensi pelanggan, dan status invoice tanpa harus mengekspor data manual setiap pekan.",
    solution:
      "Kami merancang antarmuka dark-mode berdensitas tinggi namun tetap lega, lengkap dengan grafik interaktif 60fps, notifikasi webhook billing, dan ringkasan kohort satu layar.",
    deliverables: ["Onboarding & Billing Flow", "Dashboard Analitik 60fps", "Integrasi Webhook", "Design System Dark Mode"],
    stats: [
      ["+24.8%", "Pertumbuhan MRR"],
      ["Real-time", "Webhook Billing"],
      ["60 FPS", "Grafik Interaktif"]
    ]
  },
  {
    id: 3,
    slug: "karsa-architecture",
    title: "Karsa Architecture",
    year: "2026",
    client: "Karsa Studio Jakarta",
    role: "Redesign, Motion & WebGL",
    tags: "COMPANY PROFILE • MOTION • REDESIGN",
    preset: "Upgrade & redesign",
    mediaClass: "pm-4",
    mockVariant: "editorial",
    topLeft: "KARSA STUDIO",
    topRight: "WEB INTERAKTIF",
    headline: "Identitas digital untuk arsitektur.",
    sub: "Narasi editorial dengan transisi mulus di semua layar",
    summary:
      "Redesign menyeluruh situs studio arsitektur dengan ritme editorial, transisi halus antar proyek, dan optimasi performa untuk perangkat desktop maupun mobile.",
    challenge:
      "Situs lama terasa berat, penuh gambar tak terkompresi, dan gagal merepresentasikan kualitas ruang arsitektur yang presisi dan tenang.",
    solution:
      "Kami menata ulang seluruh grid editorial, memadukan tipografi tegas dengan transisi halus antar halaman, dan memangkas waktu muat hingga skor performa menyentuh 99/100.",
    deliverables: ["Redesign Identitas Web", "Arsip 48 Proyek", "Animasi Scroll Editorial", "Optimasi Performa 99/100"],
    stats: [
      ["99/100", "Skor Performa"],
      ["48", "Arsip Proyek"],
      ["2.6×", "Durasi Kunjungan"]
    ]
  }
];

export const SERVICES: ServiceItem[] = [
  {
    num: "01",
    title: "Website perusahaan",
    desc: "Perkenalkan brand dengan narasi tajam, gerak halus, dan alur kontak yang jelas untuk calon klien."
  },
  {
    num: "02",
    title: "Website katalog",
    desc: "Bantu pelanggan menjelajah, membandingkan, dan memilih produk dengan pencarian cepat serta tampilan editorial."
  },
  {
    num: "03",
    title: "Aplikasi internal",
    desc: "Rapikan operasional, inventori, persetujuan, dan data tim dalam satu antarmuka yang ringan dipakai setiap hari."
  },
  {
    num: "04",
    title: "Pengembangan SaaS",
    desc: "Bangun produk digital berlangganan dari MVP hingga skala penuh—termasuk onboarding, billing, dan analitik."
  },
  {
    num: "05",
    title: "SaaS kustom",
    desc: "Rancang arsitektur dan modul fitur khusus mengikuti aturan bisnis unik tanpa terpaku template kaku."
  },
  {
    num: "06",
    title: "Upgrade & redesign",
    desc: "Perbarui tampilan, performa, dan pengalaman produk lama agar terasa modern, cepat, dan lebih meyakinkan."
  }
];

export const PILLARS: PillarItem[] = [
  {
    kicker: "01 / RISET & ALUR",
    title: "Mulai dari masalah nyata",
    desc: "Setiap layar memiliki alasan jelas. Kami merapikan alur pengguna sebelum menyentuh detail visual."
  },
  {
    kicker: "02 / DESAIN & GERAK",
    title: "Halus di setiap interaksi",
    desc: "Tipografi presisi, radius konsisten, dan transisi responsif yang membuat produk terasa hidup dan tenang."
  },
  {
    kicker: "03 / KODE PRODUKSI",
    title: "Cepat, rapi, siap berkembang",
    desc: "Dibangun dengan arsitektur bersih agar mudah dirawat tim internalmu saat bisnis terus bertumbuh."
  }
];

export const BRIEF_CHIPS = [
  "Website perusahaan",
  "Website katalog",
  "Aplikasi internal",
  "Pengembangan SaaS",
  "Upgrade & redesign"
];
