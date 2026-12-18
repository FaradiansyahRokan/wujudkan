import { PORTFOLIO_PROJECTS, type PortfolioProject, type ProjectTheme } from "./portfolio";

export interface MorphStory {
  rail: string;
  pillLabel: string;
  index: string;
  title: string;
  desc: string;
  status: string;
  win: string;
  metrics: [string, string][];
}

export interface ProjectOverview {
  slug: string;
  title: string;
  role: string;
  tags: string;
  preset: string;
  sub: string;
  summary: string;
  challenge: string;
  solution: string;
  deliverables: string[];
}

interface IllustrativeProject extends ProjectOverview {
  id: number;
  year: string;
  client: string;
  mediaClass: string;
  mockVariant: "catalog" | "ops" | "saas" | "editorial";
  topLeft: string;
  topRight: string;
  headline: string;
  stats: [string, string][];
  theme: ProjectTheme;
  portfolio?: never;
}

export type ProjectCase = IllustrativeProject | PortfolioProject;

export interface ServiceItem {
  num: string;
  title: string;
  desc: string;
  timeline: string;
  impact: string;
  scene: "company" | "catalog" | "ops" | "saas" | "custom" | "redesign";
  deliverables: string[];
}

export interface PillarItem {
  kicker: string;
  title: string;
  desc: string;
}

export interface TrustPoint {
  num: string;
  title: string;
  desc: string;
}

export interface GlanceCard {
  variant: "dark" | "stone" | "light";
  metric?: string;
  title: string;
  desc: string;
  stack?: string[];
  cta?: string;
}

export interface EngagementModel {
  badge: string;
  title: string;
  subtitle: string;
  anchor: string;
  theme: "light" | "dark";
  points: string[];
  preset: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const STUDIO_CONTACT = {
  email: "halo@wujudkan.id",
  whatsapp: "6281234567890",
  location: "Jakarta & Remote — Indonesia"
};

export const HERO_INDUSTRIES: string[] = [
  "Retail & E-Commerce",
  "Operasional & Logistik",
  "Properti & Arsitektur",
  "B2B & SaaS"
];

export const HERO_TRUST_POINTS: TrustPoint[] = [
  {
    num: "01",
    title: "Satu Tim, Satu Arah",
    desc: "Riset, desain antarmuka, dan kode dikerjakan langsung oleh tim inti—tanpa dilempar ke pihak ketiga."
  },
  {
    num: "02",
    title: "Fokus Dampak Bisnis",
    desc: "Setiap halaman dan fitur disusun untuk meningkatkan kepercayaan, penjualan, serta efisiensi kerja tim."
  },
  {
    num: "03",
    title: "Progres Transparan",
    desc: "Kamu bisa memantau dan mencoba langsung perkembangan produk setiap minggu lewat link preview."
  },
  {
    num: "04",
    title: "100% Milik Klien",
    desc: "Repositori kode, sistem desain, dan dokumentasi diserahkan penuh agar mudah dikembangkan kapan saja."
  }
];

export const GLANCE_CARDS: GlanceCard[] = [
  {
    variant: "dark",
    metric: "2–6 Minggu",
    title: "Dari ide ke rilis pertama",
    desc: "Siklus kerja terfokus agar bisnis tidak menunggu berbulan-bulan untuk mulai menguji pasar."
  },
  {
    variant: "stone",
    title: "Fokus Lintas Industri",
    desc: "Solusi yang menyesuaikan alur kerja tiap industri.",
    stack: ["Retail & Katalog", "Logistik & Gudang", "Arsitektur & Brand", "Platform SaaS"]
  },
  {
    variant: "light",
    metric: "100% In-House",
    title: "Desain & kode satu atap",
    desc: "Dikerjakan langsung oleh tim inti dengan serah terima repositori kode dan aset penuh.",
    cta: "Diskusi Proyek ↗"
  }
];

export const MORPH_STORIES: MorphStory[] = [
  {
    rail: "Langkah 01 — Pemetaan",
    pillLabel: "01 Pemetaan",
    index: "01 / PEMETAAN",
    title: "Pahami bisnisnya sebelum menulis kode.",
    desc: "Kami bedah tujuan bisnis, alur pelanggan, dan hambatan operasionalmu. Hasilnya berupa peta fitur prioritas, struktur halaman, dan estimasi waktu yang transparan.",
    status: "Pemetaan ruang lingkup & prioritas",
    win: "01 · pemetaan-alur",
    metrics: [
      ["3–5 Hari", "Pemetaan Alur"],
      ["Jelas", "Ruang Lingkup"],
      ["Tetap", "Estimasi Biaya"]
    ]
  },
  {
    rail: "Langkah 02 — Desain",
    pillLabel: "02 Desain",
    index: "02 / DESAIN",
    title: "Lihat dan uji bentuk produknya lebih awal.",
    desc: "Sebelum masuk pemrograman, kami rancang tampilan visual, navigasi, dan prototipe interaktif agar kamu yakin produknya nyaman dipakai tim maupun pelanggan.",
    status: "Perancangan antarmuka & prototipe",
    win: "02 · prototipe-ui",
    metrics: [
      ["1–2 Mgg", "Prototipe Siap Uji"],
      ["Konsisten", "Design System"],
      ["Terarah", "Sesi Revisi"]
    ]
  },
  {
    rail: "Langkah 03 — Rilis",
    pillLabel: "03 Rilis",
    index: "03 / RILIS",
    title: "Kode rapi, cepat, dan siap dipakai setiap hari.",
    desc: "Kami bangun sistemnya hingga siap produksi, uji di desktop maupun ponsel, luncurkan ke domainmu, lalu dampingi timmu saat mulai menggunakannya.",
    status: "Pengembangan, pengujian & peluncuran",
    win: "03 · produksi-live",
    metrics: [
      ["2–6 Mgg", "Siap Produksi"],
      ["95+", "Skor Kecepatan"],
      ["100%", "Hak Milik Kode"]
    ]
  }
];

export const PROJECTS: ProjectCase[] = [
  ...PORTFOLIO_PROJECTS,
  {
    id: 0,
    slug: "ruang-rupa",
    title: "Ruang Rupa",
    year: "2026",
    client: "Ruang Rupa Living",
    role: "UI/UX, Motion & Frontend",
    tags: "WEBSITE KATALOG • E-COMMERCE",
    preset: "Website katalog",
    mediaClass: "pm-1",
    mockVariant: "catalog",
    topLeft: "RUANGRUPA.ID",
    topRight: "KATALOG 2026",
    headline: "Furnitur kurasi untuk ruang modern.",
    sub: "120+ item · Filter material & dimensi instan",
    summary:
      "Katalog furnitur editorial dengan filter material, dimensi, dan permintaan penawaran instan—memudahkan calon pembeli memilih produk tanpa membuka katalog PDF yang berat.",
    challenge:
      "Katalog lama berbentuk PDF dan halaman statis lambat membuat calon klien arsitek maupun pemilik rumah kesulitan membandingkan dimensi, bahan kayu, dan ketersediaan stok.",
    solution:
      "Kami merancang katalog web bergaya editorial dengan pencarian instan berbasis klien, pratinjau proporsi ruang, serta alur permintaan penawaran langsung ke tim sales dalam dua klik.",
    deliverables: ["Arsitektur Informasi", "Design System Editorial", "Katalog Filter Instan", "Optimasi Kecepatan"],
    stats: [
      ["120+", "SKU Kurasi"],
      ["0.4 dtk", "Filter Instan"],
      ["+41%", "Permintaan Penawaran"]
    ],
    theme: {
      bg: "#101915",
      fg: "#eff3ec",
      muted: "#a9b9b0",
      accent: "#d4f86b",
      accentInk: "#0f1613"
    }
  },
  {
    id: 1,
    slug: "alur-ops",
    title: "Alur Ops",
    year: "2026",
    client: "Alur Distribusi Nusantara",
    role: "Product Design & Web App",
    tags: "APLIKASI INTERNAL • OPERASIONAL",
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
    ],
    theme: {
      bg: "#0e1917",
      fg: "#edf5f2",
      muted: "#9db8b1",
      accent: "#7fe0bd",
      accentInk: "#0e1917"
    }
  },
  {
    id: 2,
    slug: "ritme",
    title: "Ritme",
    year: "2026",
    client: "Ritme Technologies",
    role: "SaaS Architecture & UI",
    tags: "SAAS • ANALITIK & BILLING",
    preset: "Pengembangan SaaS",
    mediaClass: "pm-3",
    mockVariant: "saas",
    topLeft: "RITME SAAS",
    topRight: "MRR +24.8%",
    headline: "Analitik langganan tanpa spreadsheet.",
    sub: "Retensi kohort, tagihan otomatis, dan laporan tim",
    summary:
      "Platform analitik langganan untuk bisnis digital: memantau MRR, retensi pelanggan, dan penagihan otomatis dalam satu antarmuka yang fokus dan cepat.",
    challenge:
      "Founder SaaS membutuhkan visibilitas instan terhadap pertumbuhan MRR, retensi pelanggan, dan status invoice tanpa harus mengekspor data manual setiap pekan.",
    solution:
      "Kami merancang antarmuka dark-mode berdensitas tinggi namun tetap lega, lengkap dengan grafik interaktif, notifikasi webhook billing, dan ringkasan kohort satu layar.",
    deliverables: ["Onboarding & Billing Flow", "Dashboard Analitik", "Integrasi Webhook", "Design System Dark Mode"],
    stats: [
      ["+24.8%", "Pertumbuhan MRR"],
      ["Real-time", "Webhook Billing"],
      ["60 FPS", "Grafik Interaktif"]
    ],
    theme: {
      bg: "#0d111b",
      fg: "#edf1f7",
      muted: "#9aa5bd",
      accent: "#9fa8ff",
      accentInk: "#0d111b"
    }
  },
  {
    id: 3,
    slug: "karsa-architecture",
    title: "Karsa Architecture",
    year: "2026",
    client: "Karsa Studio Jakarta",
    role: "Redesign & Web Development",
    tags: "COMPANY PROFILE • REDESIGN",
    preset: "Upgrade & redesign",
    mediaClass: "pm-4",
    mockVariant: "editorial",
    topLeft: "KARSA STUDIO",
    topRight: "COMPANY PROFILE",
    headline: "Identitas digital untuk arsitektur.",
    sub: "Narasi editorial dengan transisi mulus di semua layar",
    summary:
      "Redesign menyeluruh situs studio arsitektur agar mencerminkan kualitas karya mereka—lebih cepat dibuka, lebih meyakinkan bagi klien besar, dan mudah diperbarui.",
    challenge:
      "Situs lama terasa berat, penuh gambar tak terkompresi, dan gagal merepresentasikan kualitas ruang arsitektur yang presisi dan tenang.",
    solution:
      "Kami menata ulang seluruh grid editorial, memadukan tipografi tegas dengan transisi halus antar halaman, dan memangkas waktu muat hingga skor performa menyentuh 99/100.",
    deliverables: ["Redesign Identitas Web", "Arsip 48 Proyek", "Animasi Scroll Editorial", "Optimasi Performa 99/100"],
    stats: [
      ["99/100", "Skor Performa"],
      ["48", "Arsip Proyek"],
      ["2.6×", "Durasi Kunjungan"]
    ],
    theme: {
      bg: "#181713",
      fg: "#f3f1ea",
      muted: "#b5b0a1",
      accent: "#d8c796",
      accentInk: "#181713"
    }
  }
];

export const SERVICES: ServiceItem[] = [
  {
    num: "01",
    title: "Website perusahaan",
    desc: "Bangun kredibilitas di mata klien dan investor lewat website yang tajam, cepat, dan jelas alur kontaknya.",
    timeline: "2–4 Minggu",
    impact: "+64% Kredibilitas Klien",
    scene: "company",
    deliverables: ["Arsitektur Pesan", "Desain Editorial", "Optimasi SEO & Kecepatan", "CMS Mudah Diubah"]
  },
  {
    num: "02",
    title: "Website katalog",
    desc: "Permudah pelanggan mencari, membandingkan, dan menanyakan produk tanpa tersesat di katalog PDF.",
    timeline: "3–5 Minggu",
    impact: "0.3 dtk Filter Instan",
    scene: "catalog",
    deliverables: ["Filter & Pencarian Instan", "Halaman Detail Produk", "Integrasi WhatsApp / Inquiry", "Manajemen Katalog"]
  },
  {
    num: "03",
    title: "Aplikasi internal",
    desc: "Gantikan spreadsheet dan rekap manual dengan sistem operasional khusus untuk inventori, pesanan, dan timmu.",
    timeline: "4–8 Minggu",
    impact: "-62% Rekap Manual",
    scene: "ops",
    deliverables: ["Dashboard Operasional", "Hak Akses Multi-Tim", "Pelacakan Status Real-Time", "Ekspor Laporan"]
  },
  {
    num: "04",
    title: "Pengembangan SaaS",
    desc: "Wujudkan ide produk berlangganan dari MVP hingga siap skala—lengkap dengan onboarding, billing, dan dashboard.",
    timeline: "6–10 Minggu",
    impact: "Siap Skala & Billing",
    scene: "saas",
    deliverables: ["Arsitektur Multi-User", "Onboarding & Auth", "Integrasi Pembayaran", "Analitik Pelanggan"]
  },
  {
    num: "05",
    title: "SaaS kustom",
    desc: "Rancang modul dan aturan bisnis khusus yang tidak bisa dipenuhi software jadi atau template kaku.",
    timeline: "Fleksibel / Modul",
    impact: "100% Sesuai Alur Unik",
    scene: "custom",
    deliverables: ["Pemetaan Aturan Bisnis", "Modul Kustom", "Integrasi API Pihak Ketiga", "Dokumentasi Teknis"]
  },
  {
    num: "06",
    title: "Upgrade & redesign",
    desc: "Perbarui website atau aplikasi lama yang terasa lambat dan ketinggalan zaman agar kembali meyakinkan.",
    timeline: "2–5 Minggu",
    impact: "95+ Skor Performa",
    scene: "redesign",
    deliverables: ["Audit UX & Performa", "Perombakan Antarmuka", "Migrasi Tanpa Downtime", "Skor Kecepatan 95+"]
  }
];

export const PILLARS: PillarItem[] = [
  {
    kicker: "01",
    title: "Bicara langsung dengan pembuatnya",
    desc: "Tanpa perantara berlapis—kamu berdiskusi langsung dengan desainer dan engineer yang mengerjakan produkmu."
  },
  {
    kicker: "02",
    title: "Arsitektur bersih, bukan tempelan",
    desc: "Dibangun dengan standar produksi agar cepat diakses, aman, dan siap dikembangkan tim internalmu ke depan."
  },
  {
    kicker: "03",
    title: "Pendampingan setelah rilis",
    desc: "Kami tidak menghilang setelah live. Ada masa garansi penyesuaian dan panduan penggunaan untuk timmu."
  }
];

export const ENGAGEMENT_MODELS: EngagementModel[] = [
  {
    badge: "MODEL 01",
    title: "Proyek Terarah",
    subtitle: "Ruang lingkup, jadwal, dan biaya tetap sejak awal.",
    anchor: "2–6 Minggu",
    theme: "light",
    points: [
      "Cocok untuk website perusahaan, katalog, redesign, atau MVP awal",
      "Milestone mingguan dengan link preview langsung",
      "Garansi penyesuaian pasca-rilis & serah terima penuh"
    ],
    preset: "Website perusahaan"
  },
  {
    badge: "MODEL 02",
    title: "Partner Produk",
    subtitle: "Tim desain & engineering berkelanjutan untuk produk yang terus tumbuh.",
    anchor: "Sprint Bulanan",
    theme: "dark",
    points: [
      "Cocok untuk aplikasi internal kompleks dan pengembangan SaaS",
      "Prioritas fitur fleksibel setiap siklus sprint",
      "Pemeliharaan performa, iterasi UX, dan ekspansi modul"
    ],
    preset: "Pengembangan SaaS"
  }
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Kalau baru punya ide kasar dan belum ada desain, apakah bisa dibantu dari nol?",
    answer:
      "Bisa. Justru sebagian besar proyek kami dimulai dari tahap pemetaan ide. Kami bantu menyusun alur pengguna, struktur halaman, hingga prototipe visual yang bisa kamu uji sebelum masuk ke penulisan kode."
  },
  {
    question: "Berapa lama waktu pengerjaan rata-rata sampai siap digunakan?",
    answer:
      "Untuk website perusahaan atau website katalog umumnya selesai dalam 2–4 minggu. Untuk aplikasi internal atau MVP SaaS kustom berkisar 4–8 minggu tergantung kompleksitas modul dan integrasi."
  },
  {
    question: "Bagaimana sistem pembayaran dan tahapan kerjanya?",
    answer:
      "Pembayaran dibagi bertahap berdasarkan milestone yang disepakati—dimulai dari uang muka saat pemetaan, tahap persetujuan desain/prototipe, dan pelunasan saat sistem siap diluncurkan."
  },
  {
    question: "Apakah source code dan aset desain sepenuhnya menjadi milik kami?",
    answer:
      "Ya, 100%. Setelah proyek selesai, seluruh repositori kode, aset desain, dan akses deployment diserahkan sepenuhnya kepada timmu tanpa ketergantungan lisensi tersembunyi."
  },
  {
    question: "Bagaimana jika setelah rilis tim kami butuh penyesuaian atau fitur tambahan?",
    answer:
      "Setiap proyek sudah termasuk masa pendampingan dan garansi penyesuaian pasca-rilis. Jika produk terus berkembang, kamu juga bisa melanjutkan dengan skema Partner Produk secara berkala."
  }
];

export const BRIEF_CHIPS = [
  "Website perusahaan",
  "Website katalog",
  "Aplikasi internal",
  "Pengembangan SaaS",
  "Upgrade & redesign",
  "Partner Produk"
];
