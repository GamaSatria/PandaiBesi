import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { SITE_TITLE } from "@/lib/routes";
import "./globals.css";

// Manrope adalah variable font: satu file mencakup semua ketebalan (200–800).
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  // Halaman per tampilan menambahkan namanya di depan, mis.
  // "Kepala Sekolah · 2026 Semester 1 | Dashboard Evaluasi Layanan PDBK".
  title: { default: SITE_TITLE, template: `%s | ${SITE_TITLE}` },
  description:
    "Visualisasi hasil survei instrumen evaluasi layanan PDBK (Guru, Kepala Sekolah, Orang Tua, Peserta Didik, Teman PDBK).",
};

// Inline init script: menerapkan tema tersimpan sebelum paint (hindari FOUC).
// Key localStorage harus sama dengan STORAGE_KEY di src/components/useTheme.ts.
const themeInitScript = `
(function () {
  try {
    var stored = localStorage.getItem('pdbk-theme');
    var theme = stored === 'light' || stored === 'dark' ? stored : 'light';
    var root = document.documentElement;
    root.classList.remove('theme-dark', 'theme-light');
    root.classList.add(theme === 'light' ? 'theme-light' : 'theme-dark');
    root.style.colorScheme = theme;
  } catch (e) {}
})();
`;

// Daftarkan service worker (public/sw.js) setelah halaman selesai dimuat, agar
// tidak berebut jaringan dengan isi halaman. Pada kunjungan pertama, kirim
// daftar file yang barusan dipakai supaya ikut disimpan di perangkat.
const swRegisterScript = `
(function () {
  if (!('serviceWorker' in navigator)) return;
  addEventListener('load', function () {
    navigator.serviceWorker.register('/sw.js').then(function (reg) {
      var sw = reg.installing || reg.waiting || reg.active;
      if (!sw) return;
      var kirim = function () {
        sw.postMessage({
          type: 'simpan',
          halaman: location.pathname,
          aset: performance.getEntriesByType('resource').map(function (e) { return e.name; })
        });
      };
      if (sw.state === 'activated') kirim();
      else sw.addEventListener('statechange', function () { if (sw.state === 'activated') kirim(); });
    }).catch(function () {});
  });
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" suppressHydrationWarning className={`${manrope.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full">
        <a href="#main-content" className="skip-link">Langsung ke konten utama</a>
        {children}
        {/* Hanya di build produksi: saat `npm run dev` service worker tidak dipakai. */}
        {process.env.NODE_ENV === "production" && <script dangerouslySetInnerHTML={{ __html: swRegisterScript }} />}
      </body>
    </html>
  );
}
