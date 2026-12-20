import { DashboardShell } from "@/components/DashboardShell";

// Halaman statis penuh: semua data di-hardcode di src/data, jadi halaman dibangun
// sekali saat deploy lalu disajikan langsung dari CDN Vercel. Tidak ada
// pengambilan data (Google Sheets / database) saat halaman dibuka, sehingga
// tetap cepat walau koneksi buruk dan tidak bisa "kosong" karena sumber luar gagal.
export const dynamic = "force-static";

export default function Page() {
  return <DashboardShell />;
}
