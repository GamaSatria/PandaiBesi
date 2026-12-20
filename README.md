# PandaiBesi

Repositori untuk **Dashboard Evaluasi Layanan PDBK**, aplikasi web Next.js
yang memvisualisasikan hasil survei instrumen evaluasi layanan PDBK untuk
kategori responden **Guru, Kepala Sekolah, Orang Tua, Peserta Didik**, dan
mulai 2026 Semester 2 juga **Teman PDBK** (teman sekelas peserta didik
berkebutuhan khusus).

Semua data **ditulis langsung di kode** (`dashboard/src/data/`, satu file per
periode). Setiap tampilan dibangun sekali saat deploy menjadi halaman HTML
statis dan disajikan dari CDN Vercel, tanpa database dan tanpa menunggu
Google Sheets saat halaman dibuka. Cara memperbarui data, menambah periode,
dan detail arsitektur ada di [`DOKUMENTASI-DATA.md`](DOKUMENTASI-DATA.md).

## Struktur Proyek

```
.
├── dashboard/                       # Aplikasi Next.js (App Router)
│   ├── src/data/                    # ← DATA: index.ts (daftar periode), 2026-s2.ts, 2026-s1.ts, 2025-s2.ts, 2025-s1.ts
│   ├── src/app/                     # layout, halaman "/" & /[periode]/[instrumen], globals.css
│   ├── src/components/              # DashboardShell, Sidebar, sections, charts, WordCloud, useTheme
│   ├── src/lib/                     # types.ts, routes.ts
│   ├── scripts/data-dari-sheet.mjs  # buat ulang file data dari CSV jawaban Form / Google Sheet (npm run data:sheet)
│   ├── public/                      # logo-96.webp, sw.js (service worker)
│   └── assets/                      # logo resolusi asli (tidak disajikan)
├── DOKUMENTASI-DATA.md              # Arsitektur & cara update data
└── package.json                     # Shortcut script → dashboard/ (tanpa dependensi)
```

## Teknologi

- **Next.js** 16 (App Router, Turbopack), **React** 19, **TypeScript** 5
- **Tailwind CSS** 4, **lucide-react** (ikon)
- Grafik dibuat sendiri dengan HTML/SVG (`components/charts.tsx`), tanpa pustaka chart

## Menjalankan Lokal

Prasyarat: Node.js 20+ dan npm.

```bash
cd dashboard
npm install
npm run dev        # buka http://localhost:3000
```

Tidak perlu variabel lingkungan apa pun untuk menjalankan atau men-deploy
dashboard. `dashboard/.env.local` (lihat `.env.example`) hanya dipakai oleh
`npm run data:sheet` dan **tidak boleh** di-commit.

## Perintah

Jalankan di dalam `dashboard/`, atau dari root (diteruskan ke `dashboard/`).

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server development. |
| `npm run build` | Build produksi (semua halaman dibuat statis). |
| `npm run start` | Jalankan hasil build produksi. |
| `npm run lint` | ESLint. |
| `npm run data:sheet -- --periode 2026-s2 --dari-folder <folder CSV>` | Hitung ulang data periode dari file jawaban Google Form → tulis ulang `src/data/2026-s2.ts` (tambah `--cek` untuk melihat ringkasan saja). Lihat `DOKUMENTASI-DATA.md`. |

## Tahan Internet Lambat

Informasi dashboard dibuat tetap cepat terbuka walau sinyal buruk:

- halaman statis dari CDN, CSS disisipkan langsung di HTML;
- angka & grafik sudah ada di HTML, jadi terlihat sebelum JavaScript selesai
  diunduh, dan menu tetap berfungsi tanpa JavaScript;
- setelah kunjungan pertama, service worker menyimpan halaman di perangkat:
  kunjungan berikutnya tetap terbuka walau sinyal sangat lemah atau offline.

Hasil uji lokal 20 Desember 2026: HP 390×844 dengan CPU 4× lebih lambat,
HTTPS + HTTP/2 + brotli seperti Vercel, jaringan disimulasikan termasuk jabat
tangan HTTPS. Angka = waktu sampai angka/teks dashboard terlihat (median 3
kali, GPRS 1 kali).

| Jaringan | Versi lama | Versi baru |
|---|---|---|
| 4G lambat (RTT 150 ms, 1,6 Mbps) | 1,2 dtk | 1,2 dtk |
| 3G lambat (RTT 2 dtk, 400 kbps) | 9,2 dtk | 6,7 dtk |
| 2G/EDGE (RTT 800 ms, 280 kbps) | 4,9 dtk | 3,1 dtk |
| GPRS (RTT 500 ms, 50 kbps) | 10,5 dtk | 5,2 dtk |
| Kunjungan ulang, jaringan terburuk | 6,3 dtk | ≤ 3,2 dtk |
| Offline (halaman pernah dibuka) | tidak terbuka | 0,2 dtk |

Total unduhan kunjungan pertama ±170 KB untuk kedua versi, jadi waktu sampai
JavaScript selesai (±2 dtk di 4G lambat, ±12 dtk di 3G lambat, ±31 dtk di
GPRS) hampir sama. Bedanya, isi dashboard sudah terbaca sebelum itu, dan menu
tetap bisa dipakai karena berupa tautan biasa.

## Privasi Data

Dashboard hanya menampilkan **data agregat** dan jawaban teks bebas; kolom
identitas di jawaban Form (nama, asal sekolah) tidak pernah ditampilkan atau
ditulis ke file data (kolom Nama hanya dipakai sementara untuk menyensor nama
itu bila muncul di jawaban isian). File CSV
jawaban Form berisi identitas responden: simpan di luar repo, jangan
di-commit, dan jangan menaruh alamat/ID Google Form atau Drive di repo. Nama anak di
jawaban isian disensor menjadi `*****` (lihat bagian *Sensor nama* di
`DOKUMENTASI-DATA.md`). Jangan menambahkan informasi yang dapat
mengidentifikasi responden (nama, NIK, NISN, kontak pribadi) ke data maupun
kode.
