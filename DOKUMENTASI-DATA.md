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
| **2026 Semester 2** | `src/data/2026-s2.ts` | Guru, Kepala Sekolah, Orang Tua, Peserta Didik, **Teman PDBK** | Jawaban Google Form yang diisi 1 Okt – 31 Des 2026 (unduhan 20 Des 2026): 14 / 8 / 25 / 30 / 25 responden |
| **2026 Semester 1** | `src/data/2026-s1.ts` | Guru, Kepala Sekolah, Orang Tua, Peserta Didik | Disamakan dengan pandai-besi2 (snapshot 20 Des 2026): 14 / 2 / 22 / 24 responden |
| **2025 Semester 2** | `src/data/2025-s2.ts` | Guru | Ringkasan Google Form (76 responden) |
| **2025 Semester 1** | `src/data/2025-s1.ts` | Guru | Ringkasan Google Form (17 responden) |

**Satu formulir, dua semester.** Empat Google Form (Guru, Kepala Sekolah,
Orang Tua, Peserta Didik) dipakai untuk kedua semester 2026, jadi file
jawabannya berisi dua gelombang: **Agustus 2026**
(= Semester 1) dan **11 November – 2 Desember 2026** (= Semester 2). Periode
dipisah berdasarkan tanggal pengisian (kolom *Cap waktu*/*Timestamp*):
jawaban mulai **1 Oktober 2026** masuk Semester 2. Instrumen **Teman PDBK**
baru ada di Semester 2; pertanyaan **Kelas** pada instrumen Peserta Didik juga
baru diisi di Semester 2, jadi grafik kelas Peserta Didik hanya tampil di S2.

> **Catatan 2026 S1.** Angka S1 sengaja disamakan dengan pandai-besi2. Bila
> dihitung ulang dari jawaban Form gelombang Agustus, semua angka sama kecuali
> dua opsi yang berselisih 1: Guru "bekerja sama dengan orang tua" (Form 8,
> dashboard 9) dan Peserta Didik "lebih percaya diri" (Form 8, dashboard 9).
> Selisih itu sudah ada di pandai-besi2. Teks jawaban S1 juga sudah dirapikan
> di pandai-besi2 (salah ketik, huruf khusus). Untuk memakai angka Form, cukup
> ubah dua angka itu dari 9 menjadi 8 di `2026-s1.ts` (Cara C). Menjalankan
> `npm run data:sheet -- --periode 2026-s1 …` akan menulis ulang **seluruh**
> file, termasuk teks jawaban mentah dari Form (kartu Kata Unik berubah 46 → 44).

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
│   ├── 2026-s2.ts            # data 2026 Semester 2 (5 instrumen, termasuk Teman PDBK)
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
│   ├── page.tsx              # halaman "/" (periode teratas · Guru, kini 2026 S2)
│   └── [periode]/[instrumen]/page.tsx   # halaman statis per tampilan
├── src/components/           # tampilan: DashboardShell, Sidebar, sections, charts, WordCloud
├── scripts/data-dari-sheet.mjs   # buat ulang file data dari CSV jawaban Form / Google Sheet
├── public/sw.js              # service worker (simpanan offline)
├── public/logo-96.webp       # logo (3 KB)
└── assets/logo-asli-1200.webp    # logo resolusi asli (tidak ikut disajikan)
```

### Alur data

```
src/data/2026-s*.ts  ─┐
src/data/2025-s*.ts  ─┼─► src/data/index.ts (PERIODS) ─► DashboardShell ─► halaman statis per tampilan
                      │     buatData2026 / buatData2025:
                      │     hitung persen, urutkan, label pendek
```

File periode cukup berisi **jumlah responden** yang memilih tiap opsi dan
**teks jawaban** isian. Persentase (`Math.round(jumlah / total × 100)`),
urutan dari yang terbanyak, dan label pendek dihitung otomatis. Pengecualian:
Dampak Program (Kepala Sekolah) serta sebaran kelas/jenjang tampil sesuai
urutan di file.

### Alamat tiap tampilan

Setiap kombinasi periode + instrumen punya halaman sendiri, mis.
`/2026-s2/teman`, `/2026-s1/kepsek`, `/2025-s2/guru`. Halaman `/` = periode
teratas di `index.ts` + Guru (kini 2026 S2). Alamat yang tidak ada (mis.
`/2025-s1/kepsek` atau `/2026-s1/teman`) menghasilkan 404. Menu memakai tautan biasa, jadi tetap berfungsi walau
JavaScript belum termuat; setelah JavaScript siap, pindah tampilan terjadi
seketika tanpa memuat ulang halaman.

---

## Cara update data 2026

### Cara A — dari file jawaban Google Form (disarankan)

1. Di setiap Google Form: tab **Jawaban** → ⋮ → **Download responses (.csv)**,
   lalu ekstrak zip-nya. Kumpulkan kelima CSV dalam satu folder **di luar
   repo** (file ini berisi nama & sekolah responden — jangan di-commit).
   Nama file bawaan Google sudah dikenali: "INSTRUMEN UNTUK GURU.csv",
   "… KEPALA SEKOLAH.csv", "… ORANG TUA PDBK.csv", "… PDBK.csv" (Peserta
   Didik), "… TEMAN PDBK.csv".
2. Jalankan:

```bash
cd dashboard
npm run data:sheet -- --periode 2026-s2 --dari-folder "D:/jawaban-form" --cek   # ringkasan dulu (file tidak diubah)
npm run data:sheet -- --periode 2026-s2 --dari-folder "D:/jawaban-form"         # tulis ulang src/data/2026-s2.ts
git diff                        # periksa perubahan, terutama sensor nama
npm run build                   # pastikan build lolos
git commit -am "Update data 2026 S2" && git push   # Vercel deploy otomatis
```

Skrip hanya memakai jawaban dalam **rentang tanggal periode** (daftar
`PERIODE` di skrip: S1 = s.d. 30 Sep 2026, S2 = 1 Okt – 31 Des 2026; bisa
diganti dengan `--mulai 2026-10-01 --sampai 2026-12-31`) dan menampilkan
berapa jawaban yang dilewati karena milik periode lain.

### Cara B — dari Google Sheet lewat Apps Script

Prasyarat: `dashboard/.env.local` berisi `APPS_SCRIPT_URL` (lihat
`dashboard/.env.example`), dan tab jawaban Teman PDBK diisi di `TEMAN_TAB`
bila periode memakai instrumen itu.

```bash
npm run data:sheet -- --periode 2026-s2 --cek
npm run data:sheet -- --periode 2026-s2
```

### Cara kerja skrip

Skrip membaca jawaban tiap instrumen, menyaring rentang tanggal periode,
menghitung jumlah pemilih tiap opsi, membuang isian kosong ("-", "tidak
ada", …), menyensor nama, lalu menulis file data dengan format yang sama.
Responden yang mencentang beberapa kelas (mis. "Kelas 7;Kelas 8") dihitung
di setiap kelasnya. Kolom identitas (nama, asal sekolah) tidak pernah ditulis
ke file data; kolom Nama hanya dipakai di memori untuk sensor nama (lihat di
bawah).
Skrip **berhenti tanpa mengubah file** bila:

- sebuah file/tab tidak ada, gagal diambil, atau 0 jawaban dalam periode;
- tanggal pengisian tidak bisa dibaca (atau ambigu hari/bulan);
- kolom pertanyaan tidak ditemukan (judul pertanyaan di Form diubah) — pesan
  error menampilkan daftar kolom yang ada; sesuaikan `KOLOM` di
  `scripts/data-dari-sheet.mjs`;
- ada jawaban pilihan yang tidak cocok dengan daftar opsi (teks opsi di Form
  diubah, atau isian "Lainnya") — sesuaikan `OPSI` di skrip, atau jalankan
  dengan `--abaikan-tak-dikenal`.

`--dari-folder` juga menerima `guru.json` … `teman.json` (format Apps Script)
atau `guru.csv` … `teman.csv`. Path folder boleh relatif terhadap folder
tempat perintah diketik (root repo atau `dashboard/`).

### Cara C — edit manual

Buka `dashboard/src/data/2026-s2.ts` (atau `2026-s1.ts`), ubah angka
`totalResponden`, `jumlah` tiap opsi, sebaran kelas, atau teks jawaban, lalu
commit & push. Label pendek (`singkat`) boleh dihapus atau dikosongkan
(`""`); bila kosong dibuat otomatis dari 3 kata pertama.

### Sensor nama

Jawaban isian bisa memuat nama anak. Saat `npm run data:sheet`, nama diganti
`*****` dengan aturan berikut:

1. **Nama yang tertulis di kolom "Nama …"** — kata dari kolom Nama **semua
   baris semua instrumen** di folder (semua periode) disensor di jawaban mana
   pun. Ejaan dengan/tanpa apostrof (Mu'adz ↔ Muadz), huruf hias (𝙳𝚘𝚍𝚒,
   ｆｕｌｌ, ᴅᴏᴅɪ), huruf terakhir yang diulang dan akhiran "-nya" atau angka
   (dodiii, dodinya, dodi2) ikut tertangkap. Orang tua menyebut nama anaknya,
   teman menyebut nama temannya, dan nama itu biasanya ada di kolom Nama baris
   lain. Kolom Nama hanya dipakai di memori, tidak pernah ditulis ke file.
   Pengecualian:
   - kata ≤ 2 huruf, singkatan, dan sapaan/sebutan hubungan (Ibu, Bapak, Anak,
     Mbah, Nenek, Kak, Teh, …) diabaikan;
   - kata yang juga sering dipakai sebagai kata biasa (daftar `AMBIGU`: putri,
     indah, raya, bintang, …) hanya disensor bila berhuruf kapital dan bukan
     frasa biasa ("Putri saya", "Hari Raya", "Hari Guru", "bulan Ramadhan",
     "Bintang kelas", "Masjid Agung"); selebihnya masuk daftar *Periksa juga*;
   - nama yang juga kata umum atau sapaan (mis. Bagus, Amin, Didik, Ade)
     **tidak** disensor otomatis, tetapi masuk *Periksa juga* bila ditulis
     berkapital;
   - frasa tetap ("Idul Fitri", "Allahu Akbar", "puji syukur", "surat Yasin",
     …) dibiarkan walau salah satu katanya ada di kolom Nama.
   Kata kolom Nama yang juga kata biasa tetap bisa tersensor di kalimat biasa
   ("budi pekerti", "lomba catur" bila ada nama Budi/Catur) — terlihat di
   daftar PERIKSA.
2. **Setelah kata pengantar**:
   - sesudah "an.", "a.n.", "a/n", "bernama", "namanya", "namaku", "nama
     saya", "atas nama", "dipanggil", "named" (boleh diikuti ":", tanda kutip,
     atau "adalah"), kata berikutnya disensor, juga yang berhuruf kecil atau
     yang berupa kata umum berkapital ("bernama Bagus"). Kata umum berhuruf
     kecil dilewati ("namanya juga", "atas nama keluarga *****"). Sesudah
     "dipanggil"/"atas nama", kata berhuruf kecil hanya disensor bila ada ":"
     atau tanda kutip, atau "biasa/akrab dipanggil" ("dipanggil maju" utuh);
   - sesudah "ananda" dan sapaan (bu, pak, bunda, si, dek, kak, mas, mbak/mba,
     teh, kang, bang, neng, mbah, ust., dr. bertitik, miss, …) hanya bila kata
     itu berawalan kapital dan bukan kata umum atau singkatan ("pak Andi",
     bukan "bu guru", "Bu GPK", "dr SLB" atau "Ananda terlihat …"). Jabatan
     sesudah sapaan dilewati ("Pak Lurah" utuh, "Pak Haji *****").
   Kata berkapital sesudahnya ikut disensor (nama lengkap).
3. **Nama diketik kapital di tengah kalimat biasa** ("Saya BUDI SANTOSO suka
   …", juga "MU'ADZ"): 2+ kata kapital berturut-turut yang bukan singkatan
   (PDBK, ABK, IPA, PJOK, UTS, HUT RI, …; daftar `SINGKATAN`) dan bukan kata
   umum ("SANGAT BAIK", "LUAR BIASA"), bila didahului penanda nama (saya,
   teman, sama, kasih, untuk, bu, pak, …), diikuti "sudah/bisa/…", atau
   memuat nama dari kolom Nama. Penekanan seperti "PERLU DITINGKATKAN" atau
   "PENCAK SILAT" dibiarkan (masuk *Periksa juga*).
4. **Nama tambahan**: `REDACT_NAMES=nama1,nama2` di `dashboard/.env.local`
   (untuk nama yang tidak ada di kolom Nama mana pun). Simpan di `.env.local`
   saja (tidak ikut ke GitHub), jangan di kode.

Di akhir keluaran skrip (juga dengan `--cek`) dicetak dua daftar:

- **Sensor nama — PERIKSA**: setiap jawaban yang tersensor (asli → jadi).
  Pastikan yang tersensor memang nama (dan nama belakang tidak tertinggal).
- **Periksa juga**: jawaban yang **tidak** tersensor tetapi mungkin memuat
  nama: kata berkapital di tengah kalimat, kata huruf kecil setelah sapaan
  atau "namanya" ("ananda dodi", "teman saya bernama bagus"), kata di awal
  kalimat atau setelah "alhamdulillah/anak saya" sebelum "sudah/bisa/
  terlihat/…" ("dodi sudah bisa"), kata dalam kurung, kata dari kolom Nama
  yang dikecualikan di aturan 1, serta jawaban yang seluruhnya kapital atau
  berhuruf kapital tiap kata. Bila ternyata nama, tambahkan ke
  `REDACT_NAMES` lalu jalankan ulang.

Yang **tidak** tertangkap sama sekali: nama yang tidak ada di kolom Nama mana
pun, ditulis huruf kecil di tengah kalimat tanpa pengantar ("main sama dodi").
Karena itu baca juga jawaban isian yang baru sebelum commit.

Bila suatu instrumen tidak punya kolom "Nama", skrip mencetak peringatan
(aturan 1 tidak berlaku untuk instrumen itu). Periksa kedua daftar dan
`git diff` sebelum commit: aturan otomatis tidak mungkin sempurna.

---

## Menambah periode baru (mis. 2027 Semester 1)

1. Tambahkan kodenya ke tipe `Period` di `src/lib/types.ts`:
   `export type Period = "2027-s1" | "2026-s2" | "2026-s1" | "2025-s2" | "2025-s1";`
2. Tambahkan rentang tanggal & instrumennya ke `PERIODE` di
   `scripts/data-dari-sheet.mjs`, mis.
   `"2027-s1": { mulai: "2027-01-01", sampai: "2027-06-30", instrumen: ["guru", "kepsek", "ortu", "siswa", "teman"] }`.
3. Buat file datanya: `npm run data:sheet -- --periode 2027-s1 --dari-folder <folder CSV>`
   (atau salin `2026-s2.ts` menjadi `2027-s1.ts` dan ganti nama
   konstanta menjadi `DATA_2027_S1`).
4. Daftarkan di `PERIODS` pada `src/data/index.ts` — taruh **paling atas**
   agar menjadi periode default di halaman `/`:
   ```ts
   import { DATA_2027_S1 } from "./2027-s1";
   { key: "2027-s1", label: "2027 Semester 1", versi: 2026, sections: ["guru", "kepsek", "ortu", "siswa", "teman"], data: DATA_2027_S1 },
   ```
   `sections` menentukan instrumen yang muncul di menu periode itu; instrumen
   lain tampil "Tidak ada".
5. `npm run build`, lalu `git add dashboard/src/data/2027-s1.ts` (file baru tidak
   ikut `git commit -a`), commit & push. Halaman `/2027-s1/...` dibuat otomatis;
   alamat periode lama (mis. `/2026-s2/guru`) tetap berlaku.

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
| Sebaran Guru per Kelas | donut | kolom |
| Pemahaman / Keterampilan | segilima (regulasi) | batang horizontal (keterampilan) |
| Skill yang Didapat | segilima | — |
| Kemampuan Siswa/i | batang horizontal (%) | — |
| Pendampingan yang Masih Dibutuhkan | — | daftar bernomor |

Instrumen lain (versi 2026):

| Instrumen | Kartu ringkasan | Grafik |
|---|---|---|
| Kepala Sekolah | responden, sekolah, rata-rata dampak | donut jenjang, batang dampak (jumlah & %), daftar saran |
| Orang Tua | responden, rata-rata manfaat, aspek tertinggi, testimoni | batang manfaat (%), kutipan testimoni |
| Peserta Didik | responden, rata-rata pengalaman, aspek tertinggi, kata unik | kolom kelas (bila ada data kelas, mulai 2026 S2), segilima pengalaman, word cloud |
| **Teman PDBK** (mulai 2026 S2) | responden, kelas terbanyak, rata-rata perkembangan, aspek tertinggi | kolom kelas, batang perkembangan teman PDBK (jumlah & %), word cloud "hal yang paling disukai" |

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
  dengan tautan ke halaman utama (dari sana semua tampilan tetap bisa dibuka),
  asalkan halaman utama pernah dibuka di perangkat itu.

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
