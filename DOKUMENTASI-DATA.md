# Dokumentasi Data Dashboard PDBK

## Ringkasan

Semua data dashboard **ditulis langsung di kode** (folder `dashboard/src/data/`),
satu file per periode. Tidak ada database dan tidak ada pengambilan data ke
Google Sheets saat halaman dibuka: setiap tampilan dibangun **sekali saat
deploy** menjadi halaman HTML statis, lalu disajikan dari CDN Vercel. Hasilnya
cepat, tetap tampil walau Google Sheets/Apps Script sedang bermasalah, dan
angka yang tampil selalu sama dengan yang ada di file.

| Periode | File data | Instrumen | Sumber angka |
|---|---|---|---|
| **2026 Semester 1** | `src/data/2026-s1.ts` | Guru, Kepala Sekolah, Orang Tua, Peserta Didik | Disamakan dengan pandai-besi2 (snapshot 20 Des 2026): 14 / 2 / 22 / 24 responden |
| **2025 Semester 2** | `src/data/2025-s2.ts` | Guru | Ringkasan Google Form (76 responden) |
| **2025 Semester 1** | `src/data/2025-s1.ts` | Guru | Ringkasan Google Form (17 responden) |

> **Kenapa dulu statistik 2026 hilang?** Versi lama membaca Google Sheet saat
> halaman dibuka dan mencari kolom berdasarkan **judul pertanyaan persis**.
> Judul empat pertanyaan pilihan di Google Form kemudian diubah (mis.
> "program dari perguruan tinggi" → "program pendampingan dari mitra",
> "layanan asesmen" → "bantuan/layanan"), sehingga kolomnya tidak ditemukan
> dan grafiknya diam-diam tampil kosong/0%. Sekarang data ditulis di kode, dan
> skrip pembaruan (`npm run data:sheet`) **berhenti dengan pesan jelas** bila
> judul atau opsi pertanyaan berubah.

---

## Struktur file

```
dashboard/
├── src/data/                 ← SEMUA DATA ADA DI SINI
│   ├── index.ts              # daftar periode (urutan menu, periode default)
│   ├── 2026-s1.ts            # data 2026 Semester 1
│   ├── 2025-s2.ts            # data 2025 Semester 2
│   ├── 2025-s1.ts            # data 2025 Semester 1
│   ├── instrumen-2026.ts     # format data instrumen 2026 + hitung persen/urutan/label
│   └── instrumen-2025.ts     # format data instrumen 2025 (opsi pertanyaan + hitung persen)
├── src/lib/
│   ├── types.ts              # tipe data (Period, DashboardData, …)
│   └── routes.ts             # alamat tiap tampilan, mis. /2026-s1/kepsek
├── src/app/
│   ├── layout.tsx            # kerangka HTML, font, tema, pendaftaran service worker
│   ├── page.tsx              # halaman "/" (2026 S1 · Guru)
│   └── [periode]/[instrumen]/page.tsx   # halaman statis per tampilan
├── src/components/           # tampilan: DashboardShell, Sidebar, sections, charts, WordCloud
├── scripts/data-dari-sheet.mjs   # buat ulang file data dari Google Sheet
├── public/sw.js              # service worker (simpanan offline)
├── public/logo-96.webp       # logo (3 KB)
└── assets/logo-asli-1200.webp    # logo resolusi asli (tidak ikut disajikan)
```

### Alur data

```
src/data/2026-s1.ts  ─┐
src/data/2025-s*.ts  ─┼─► src/data/index.ts (PERIODS) ─► DashboardShell ─► halaman statis per tampilan
                      │     buatData2026 / buatData2025:
                      │     hitung persen, urutkan, label pendek
```

File periode cukup berisi **jumlah responden** yang memilih tiap opsi dan
**teks jawaban** isian. Persentase (`Math.round(jumlah / total × 100)`),
urutan dari yang terbanyak, dan label pendek dihitung otomatis.

### Alamat tiap tampilan

Setiap kombinasi periode + instrumen punya halaman sendiri, mis.
`/2026-s1/kepsek`, `/2026-s1/ortu`, `/2025-s2/guru`. Halaman `/` = periode
teratas di `index.ts` + Guru. Alamat yang tidak ada (mis. `/2025-s1/kepsek`)
menghasilkan 404. Menu memakai tautan biasa, jadi tetap berfungsi walau
JavaScript belum termuat; setelah JavaScript siap, pindah tampilan terjadi
seketika tanpa memuat ulang halaman.

---

## Cara update data 2026 Semester 1

### Cara A — otomatis dari Google Sheet (disarankan)

Prasyarat sekali saja: `dashboard/.env.local` berisi `APPS_SCRIPT_URL`
(lihat `dashboard/.env.example`).

```bash
cd dashboard
npm run data:sheet -- --cek     # lihat ringkasan dulu (file tidak diubah)
npm run data:sheet              # tulis ulang src/data/2026-s1.ts
git diff                        # periksa perubahan, terutama sensor nama
npm run build                   # pastikan build lolos
git commit -am "Update data 2026 S1" && git push   # Vercel deploy otomatis
```

Skrip mengambil keempat tab (Guru, Kepsek, Ortu, Siswa), menghitung jumlah
pemilih tiap opsi, membuang isian kosong ("-", "tidak ada", …), menyensor
nama, lalu menulis file data dengan format yang sama. Guru yang mengajar
beberapa kelas (mis. "Kelas 7, Kelas 8") dihitung di setiap kelasnya. Skrip **berhenti tanpa
mengubah file** bila:

- sebuah tab gagal diambil atau kosong;
- kolom pertanyaan tidak ditemukan (judul pertanyaan di Form diubah) — pesan
  error menampilkan daftar kolom yang ada; sesuaikan `KOLOM` di
  `scripts/data-dari-sheet.mjs`;
- ada jawaban pilihan yang tidak cocok dengan daftar opsi (teks opsi di Form
  diubah, atau isian "Lainnya") — sesuaikan `OPSI` di skrip, atau jalankan
  dengan `--abaikan-tak-dikenal`.

Opsi lain: `--periode 2026-s2` (tulis ke file periode lain),
`--dari-folder <folder>` (baca `guru.json`, `kepsek.json`, `ortu.json`,
`siswa.json` tanpa internet).

### Cara B — edit manual

Buka `dashboard/src/data/2026-s1.ts`, ubah angka `totalResponden`, `jumlah`
tiap opsi, atau teks jawaban, lalu commit & push. Label pendek (`singkat`)
boleh dihapus; bila kosong dibuat otomatis dari 3 kata pertama.

### Sensor nama

Jawaban isian bisa memuat nama anak. Saat `npm run data:sheet`:

- kata setelah "ananda", "an.", "bernama", atau "namanya" disensor otomatis
  menjadi `*****`;
- nama yang diketahui disensor di mana pun muncul: daftar tetap di
  `NAMA_DISENSOR` (skrip) **ditambah** `REDACT_NAMES=nama1,nama2` di
  `dashboard/.env.local`. Simpan nama baru di `.env.local` saja (tidak ikut
  ke GitHub), jangan di kode.

Tetap periksa `git diff` sebelum commit: nama yang ditulis tanpa pengantar
dan belum terdaftar tidak bisa dikenali otomatis.

---

## Menambah periode baru (mis. 2026 Semester 2)

1. Tambahkan kodenya ke tipe `Period` di `src/lib/types.ts`:
   `export type Period = "2026-s2" | "2026-s1" | "2025-s2" | "2025-s1";`
2. Buat file datanya: `npm run data:sheet -- --periode 2026-s2`
   (atau salin `2026-s1.ts` menjadi `2026-s2.ts` dan ganti nama
   konstanta menjadi `DATA_2026_S2`).
3. Daftarkan di `PERIODS` pada `src/data/index.ts` — taruh **paling atas**
   agar menjadi periode default di halaman `/`:
   ```ts
   import { DATA_2026_S2 } from "./2026-s2";
   { key: "2026-s2", label: "2026 Semester 2", versi: 2026, sections: ["guru", "kepsek", "ortu", "siswa"], data: DATA_2026_S2 },
   ```
4. `npm run build`, commit & push. Halaman `/2026-s2/...` dibuat otomatis;
   alamat periode lama (mis. `/2026-s1/guru`) tetap berlaku.

Periode dengan instrumen versi 2025 (Guru saja, grafik segilima): pakai
`buatData2025` seperti di `2025-s1.ts` dan isi `versi: 2025`.

## Update data 2025

Buka `2025-s1.ts` / `2025-s2.ts`, ubah `totalResponden`, `sebaranKelas`, atau
jumlah pemilih di `regulasi` / `skill` / `kemampuan`. Teks opsi ada di
`instrumen-2025.ts` (`REGULASI`, `SKILL_GURU`, `KEMAMPUAN_PDBK`) dan berlaku
untuk kedua semester. Opsi yang tidak diisi angkanya tidak ditampilkan.

---

## Tampilan 2025 vs 2026

`GuruSection` menampilkan grafik berbeda sesuai `versi` periode di `index.ts`:

| Bagian | versi 2025 | versi 2026 |
|---|---|---|
| Sebaran Guru per Kelas | donut | batang |
| Pemahaman / Keterampilan | segilima (regulasi) | batang horizontal (keterampilan) |
| Skill yang Didapat | segilima | — |
| Kemampuan Siswa/i | kolom | — |
| Pendampingan yang Masih Dibutuhkan | — | daftar bernomor |

Catatan: kartu **Kata Unik** (Peserta Didik) dihitung otomatis dari jawaban
(46 untuk data 2026 S1); pandai-besi2 menuliskan angka tetap 21.

---

## Kinerja di internet lambat

- Halaman statis dari CDN, tanpa menunggu database/Google Sheets.
- CSS disisipkan di HTML (`experimental.inlineCss` di `next.config.ts`):
  halaman langsung tampil rapi tanpa unduhan CSS terpisah.
- Isi halaman sudah lengkap di HTML: angka & grafik terlihat sebelum
  JavaScript selesai diunduh; menu (termasuk menu HP berbasis `<details>`)
  tetap berfungsi tanpa JavaScript.
- Logo kecil (96×96 px, 3 KB) disajikan sebagai file statis dengan cache 1 tahun,
  tanpa layanan optimasi gambar.
- **Service worker** (`public/sw.js`): setelah kunjungan pertama, halaman,
  JS/CSS, font, dan logo tersimpan di perangkat. Kunjungan berikutnya tetap
  mengambil versi terbaru bila jaringan menjawab dalam 3 detik; bila tidak
  (sinyal sangat lemah/offline), salinan tersimpan langsung ditampilkan.
  Permintaan halaman dimulai sambil service worker bersiap (*navigation
  preload*), jadi tidak menambah jeda saat jaringan normal.
  Alamat yang belum pernah dibuka saat offline diarahkan ke halaman petunjuk
  dengan tautan ke halaman utama (dari sana semua tampilan tetap bisa dibuka).

Hasil uji kecepatan (versi lama vs baru): lihat `README.md`, bagian
*Tahan Internet Lambat*.

### Service worker: perawatan

- Mengubah **data** tidak perlu menyentuh `sw.js`: pengunjung otomatis
  mendapat versi baru saat online.
- Mengubah **strategi** di `sw.js`: naikkan `VERSION` (mis. `"v2"`) agar
  simpanan lama dibersihkan.
- Darurat (ingin mematikan service worker untuk semua pengunjung): ganti isi
  `public/sw.js` dengan kode di bawah, hapus skrip pendaftaran di
  `src/app/layout.tsx`, lalu deploy.

  ```js
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (e) =>
    e.waitUntil((async () => {
      for (const k of await caches.keys()) await caches.delete(k);
      await self.registration.unregister();
      for (const c of await self.clients.matchAll()) c.navigate(c.url);
    })()),
  );
  ```
