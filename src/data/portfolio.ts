import type { ImageMetadata } from "astro";
import type { ProjectOverview } from "./studio";
import avelaCover from "../assets/karya/rona-avela/cover.webp";
import avelaHome from "../assets/karya/rona-avela/beranda.webp";
import avelaTreatments from "../assets/karya/rona-avela/katalog-perawatan.webp";
import avelaClinic from "../assets/karya/rona-avela/suasana-klinik.webp";
import velloraCover from "../assets/karya/vellora/cover.webp";
import velloraHome from "../assets/karya/vellora/beranda.webp";
import velloraTreatments from "../assets/karya/vellora/perawatan-dan-dokter.webp";
import velloraGallery from "../assets/karya/vellora/galeri-dan-footer.webp";
import selaCover from "../assets/karya/rona-sela/cover.webp";
import selaHome from "../assets/karya/rona-sela/beranda.webp";
import selaInterior from "../assets/karya/rona-sela/interior.webp";
import selaTreatments from "../assets/karya/rona-sela/pilihan-perawatan.webp";

export interface ProjectTheme {
  bg: string;
  fg: string;
  muted: string;
  accent: string;
  accentInk: string;
}

export interface PortfolioProject extends ProjectOverview {
  brand: string;
  theme: ProjectTheme;
  portfolio: {
    cover: ImageMetadata;
    coverAlt: string;
    background: string;
    gallery: { image: ImageMetadata; caption: string; alt: string }[];
  };
}

export const PORTFOLIO_PROJECTS: PortfolioProject[] = [
  {
    slug: "rona-avela",
    title: "Rona Avela",
    brand: "Rona Avela Skin & Aesthetic Clinic",
    role: "Desain Website",
    tags: "WEBSITE KLINIK • KATALOG PERAWATAN",
    preset: "Website perusahaan",
    sub: "Katalog perawatan dengan tampilan hangat dan alur konsultasi yang jelas.",
    summary: "Konsep website klinik estetika yang memperkenalkan pilihan perawatan, suasana klinik, dan cara memulai konsultasi.",
    challenge: "Calon pengunjung perlu memahami pilihan perawatan sekaligus mendapat gambaran tentang suasana klinik sebelum membuat janji.",
    solution: "Kami menata katalog dalam daftar yang mudah dipindai, menampilkan foto ruang klinik, dan menyediakan tombol untuk membuat janji dari beranda.",
    deliverables: ["Desain Beranda", "Katalog Perawatan", "Halaman Suasana Klinik"],
    theme: {
      bg: "#1b1411",
      fg: "#f7efe6",
      muted: "#c6b4a6",
      accent: "#dc8b62",
      accentInk: "#1b1411"
    },
    portfolio: {
      cover: avelaCover,
      coverAlt: "Mockup website Rona Avela dengan palet krem dan terakota.",
      background: "linear-gradient(135deg, #eee2d1 0%, #c18e73 55%, #694334 100%)",
      gallery: [
        { image: avelaHome, caption: "Beranda", alt: "Beranda Rona Avela dengan potret dan tombol untuk membuat janji." },
        { image: avelaTreatments, caption: "Katalog perawatan", alt: "Katalog Rona Avela dengan kategori dan daftar pilihan perawatan." },
        { image: avelaClinic, caption: "Suasana klinik", alt: "Halaman klinik Rona Avela dengan foto ruang tunggu dan interior." }
      ]
    }
  },
  {
    slug: "vellora",
    title: "Vellora",
    brand: "Vellora Aesthetic Studio",
    role: "Desain Website",
    tags: "WEBSITE KLINIK • JADWAL DOKTER",
    preset: "Website perusahaan",
    sub: "Pilihan perawatan, jadwal dokter, dan panduan kunjungan pertama.",
    summary: "Konsep website Vellora Aesthetic Studio yang menyatukan informasi perawatan kulit, jadwal praktik dokter, dan persiapan kunjungan pertama.",
    challenge: "Pengunjung perlu menemukan informasi perawatan dan jadwal dokter sebelum menentukan kapan akan datang.",
    solution: "Kami mengelompokkan pilihan perawatan dan menampilkan jadwal di kartu dokter. Galeri serta panduan kunjungan memberi gambaran tentang pengalaman di studio.",
    deliverables: ["Desain Beranda", "Pilihan Perawatan", "Jadwal Dokter", "Galeri Studio"],
    theme: {
      bg: "#190d13",
      fg: "#f8edf1",
      muted: "#c9aab6",
      accent: "#df8fa0",
      accentInk: "#190d13"
    },
    portfolio: {
      cover: velloraCover,
      coverAlt: "Mockup website Vellora dengan palet burgundi dan foto interior studio.",
      background: "linear-gradient(135deg, #331221 0%, #76394b 56%, #bb8574 100%)",
      gallery: [
        { image: velloraHome, caption: "Beranda", alt: "Beranda Vellora dengan foto meja resepsionis dan tautan untuk melihat pilihan perawatan." },
        { image: velloraTreatments, caption: "Perawatan dan jadwal dokter", alt: "Pilihan perawatan dan dua kartu dokter dengan jadwal praktik di Vellora." },
        { image: velloraGallery, caption: "Galeri dan panduan kunjungan", alt: "Galeri Vellora, informasi kunjungan pertama, dan bagian bawah website." }
      ]
    }
  },
  {
    slug: "rona-sela",
    title: "Rona Sela",
    brand: "Rona Sela",
    role: "Identitas Visual & Desain Website",
    tags: "WEBSITE KLINIK • IDENTITAS VISUAL",
    preset: "Website perusahaan",
    sub: "Identitas visual dan website untuk mengenal klinik sebelum kunjungan pertama.",
    summary: "Konsep identitas visual dan website klinik estetika dengan bahasa percakapan, foto interior, dan daftar pilihan perawatan.",
    challenge: "Pengunjung baru perlu gambaran tentang pilihan perawatan dan apa yang bisa mereka harapkan saat pertama kali datang.",
    solution: "Kami memakai sapaan langsung di beranda, lalu menyusun panduan kunjungan, foto interior, dan daftar perawatan agar informasi mudah ditemukan.",
    deliverables: ["Identitas Visual", "Desain Beranda", "Panduan Kunjungan Pertama", "Pilihan Perawatan"],
    theme: {
      bg: "#1d1317",
      fg: "#f9eef1",
      muted: "#ccb3bd",
      accent: "#e59aa9",
      accentInk: "#1d1317"
    },
    portfolio: {
      cover: selaCover,
      coverAlt: "Mockup Rona Sela yang menampilkan beranda, foto ruang klinik, dan palet warna.",
      background: "linear-gradient(135deg, #f0e4dc 0%, #c99b9e 54%, #783f4f 100%)",
      gallery: [
        { image: selaHome, caption: "Beranda", alt: "Beranda Rona Sela dengan potret dan sapaan Kulit lagi rewel? Yuk, ngobrol." },
        { image: selaInterior, caption: "Interior dan kunjungan pertama", alt: "Foto interior klinik dan panduan untuk pengunjung pertama Rona Sela." },
        { image: selaTreatments, caption: "Pilihan perawatan", alt: "Daftar pilihan perawatan Rona Sela di samping foto produk dalam palet merah muda." }
      ]
    }
  }
];
