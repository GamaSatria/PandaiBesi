#!/usr/bin/env node
// Buat ulang file data periode (mis. src/data/2026-s2.ts) dari jawaban Google Form.
//
//   npm run data:sheet -- --periode 2026-s2 --dari-folder <folder>   baca file jawaban (CSV/JSON) di folder
//   npm run data:sheet -- --periode 2026-s1                          ambil dari Google Sheet lewat Apps Script
// Pilihan tambahan:
//   --cek                    hanya tampilkan ringkasan, file data tidak diubah
//   --mulai 2026-10-01       pakai jawaban mulai tanggal ini     (bawaan: lihat PERIODE di bawah)
//   --sampai 2026-12-31      pakai jawaban sampai tanggal ini    (inklusif, tanggal WIB)
//   --sumber "keterangan"    keterangan sumber data yang ditulis di kepala file data
//   --abaikan-tak-dikenal    lanjut walau ada jawaban pilihan yang tidak dikenali
//
// --dari-folder: taruh file jawaban tiap instrumen APA ADANYA, mis. dari Google
// Form → tab Jawaban → ⋮ → "Download responses (.csv)" (ekstrak zip-nya).
// Nama file dikenali dari kata kuncinya: "guru", "kepala sekolah", "orang tua",
// "teman", "pdbk"/"peserta didik"/"siswa" — mis. "INSTRUMEN UNTUK TEMAN PDBK.csv".
// Boleh juga guru.csv / kepsek.csv / ortu.csv / siswa.csv / teman.csv (atau .json).
//
// PENTING — satu formulir dipakai untuk beberapa periode, jadi file jawaban juga
// berisi gelombang lama. Skrip hanya memakai jawaban dalam rentang tanggal
// periode (PERIODE di bawah) dan menampilkan berapa yang dilewati.
//
// Pengaturan di dashboard/.env.local (tidak ikut di-commit):
//   APPS_SCRIPT_URL=https://script.google.com/macros/s/.../exec   (sumber tanpa --dari-folder)
//   GURU_TAB, KEPSEK_TAB, ORTU_TAB, SISWA_TAB  nama tab (bawaan "Form Responses 1".."4")
//   TEMAN_TAB                                  tab jawaban Teman PDBK bila ada di Sheet yang sama
//   REDACT_NAMES=nama1,nama2                   nama tambahan yang disensor di jawaban isian (lihat "sensor nama")
//
// Skrip ini SENGAJA berhenti dengan pesan jelas bila kolom/opsi/tanggal di
// Google Form tidak cocok (penyebab statistik 2026 dulu kosong), alih-alih
// diam-diam menulis 0. Setelah menjalankan: periksa perubahan (git diff),
// `npm run build`, lalu commit & push.

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// ---------------------------------------------------------------------------
// Periode: rentang tanggal jawaban + instrumen yang dipakai. Periode baru →
// tambahkan di sini (dan daftarkan tampilannya di src/data/index.ts).
// ---------------------------------------------------------------------------
const PERIODE = {
  // Gelombang Agustus 2026 (= data pandai-besi2).
  "2026-s1": { mulai: "2026-01-01", sampai: "2026-09-30", instrumen: ["guru", "kepsek", "ortu", "siswa"] },
  // Gelombang November–Desember 2026, ditambah instrumen Teman PDBK.
  "2026-s2": { mulai: "2026-10-01", sampai: "2026-12-31", instrumen: ["guru", "kepsek", "ortu", "siswa", "teman"] },
};

// ---------------------------------------------------------------------------
// Pertanyaan & opsi di Google Form. Bila teks di Form diubah, sesuaikan di sini.
// ---------------------------------------------------------------------------

/** Kolom dicari berdasarkan AWALAN judul pertanyaan (huruf besar/kecil & spasi diabaikan). */
const KOLOM = {
  guru: {
    kelas: ["Mengajar"],
    keterampilan: ["Ketrampilan mana sajakah", "Keterampilan mana sajakah"],
    kebutuhan: ["Pendampingan apa yang masih dibutuhkan"],
  },
  kepsek: {
    jenjang: ["Jenjang"],
    dampak: ["Hal apakah yang terjadi di sekolah"],
    saran: ["Saran untuk perbaikan program"],
  },
  ortu: {
    manfaat: ["Hal apakah yang Ibu Bapak"],
    testimoni: ["Perubahan positif yang terlihat"],
  },
  siswa: {
    kelas: ["Kelas"], // ada mulai 2026 Semester 2 (tidak wajib diisi)
    pengalaman: ["Pengalaman belajar"],
    disukai: ["Hal yang paling saya sukai"],
  },
  teman: {
    kelas: ["Kelas"],
    perkembangan: ["Perkembangan yang terlihat dari teman"],
    disukai: ["Hal yang paling saya sukai"],
  },
};

/** Judul kolom waktu pengisian di ekspor Google Form / Sheet. */
const KOLOM_WAKTU = /^(timestamp|cap waktu|stempel waktu|tanda waktu)$/i;

/** Opsi tiap pertanyaan pilihan (checkbox): teks persis seperti di Form + label pendek untuk kartu ringkasan. */
const OPSI = {
  keterampilan: [
    ["Saya dapat bekerja sama dengan orang tua dalam mendukung pembelajaran peserta didik", "Bekerja sama dengan orang tua"],
    ["Saya dapat mengidentifikasi kebutuhan belajar peserta didik berkebutuhan khusus", "Identifikasi kebutuhan belajar PDBK"],
    ["Saya dapat menyesuaikan pembelajaran sesuai kebutuhan peserta didik", "Menyesuaikan pembelajaran sesuai kebutuhan"],
    ["Saya dapat menggunakan media pembelajaran yang ramah bagi semua peserta didik", "Menggunakan media pembelajaran ramah"],
    ["Saya lebih percaya diri mengajar di kelas inklusif", "Lebih percaya diri mengajar kelas inklusif"],
  ],
  dampak: [
    ["Pendampingan membantu sekolah mengidentifikasi kebutuhan peserta didik berkebutuhan khusus", "Membantu sekolah mengidentifikasi kebutuhan PDBK"],
    ["Guru di sekolah saya lebih siap melayani peserta didik berkebutuhan khusus setelah pendampingan", "Guru lebih siap melayani PDBK setelah pendampingan"],
    ["Program pendampingan membantu penyusunan program layanan bagi peserta didik berkebutuhan khusus", "Membantu penyusunan program layanan PDBK"],
    ["Kolaborasi antara sekolah, orang tua, dan pihak pendamping semakin baik", "Kolaborasi sekolah, orang tua, dan pendamping semakin baik"],
    ["Pendampingan membantu penyelesaian masalah yang dihadapi sekolah terkait pendidikan inklusif", "Membantu penyelesaian masalah pendidikan inklusif"],
  ],
  manfaat: [
    ["Guru terbuka untuk berdiskusi tentang kebutuhan anak", "Guru terbuka untuk berdiskusi tentang kebutuhan anak"],
    ["Anak saya merasa nyaman belajar di sekolah", "Anak saya merasa nyaman belajar di sekolah"],
    ["Anak saya menunjukkan perkembangan yang positif setelah mendapatkan layanan di sekolah", "Anak saya menunjukkan perkembangan yang positif"],
    ["Saya merasa dihargai sebagai mitra sekolah dalam mendukung pendidikan anak", "Saya merasa dihargai sebagai mitra sekolah"],
    ["Komunikasi antara sekolah dan orang tua berjalan dengan baik", "Komunikasi antara sekolah dan orang tua berjalan baik"],
  ],
  pengalaman: [
    ["Guru membantu saya ketika mengalami kesulitan belajar", "Guru membantu saya ketika mengalami kesulitan belajar"],
    ["Saya senang belajar di sekolah", "Saya senang belajar di sekolah"],
    ["Saya lebih percaya diri setelah mengikuti pembelajaran di sekolah", "Saya lebih percaya diri setelah mengikuti pembelajaran"],
    ["Saya bisa belajar bersama teman-teman dengan nyaman", "Saya bisa belajar bersama teman-teman dengan nyaman"],
    ["Saya berani bertanya atau menyampaikan pendapat", "Saya berani bertanya atau menyampaikan pendapat"],
  ],
  perkembangan: [
    ["Saya menjadi tahu kebutuhan khusus dari teman saya", "Tahu kebutuhan khusus teman"],
    ["Saya melihat teman saya bisa bermain bersama dengan teman lainnya", "Teman bisa bermain bersama teman lain"],
    ["Saya melihat teman saya lebih berani bertanya atau menyampaikan pendapat", "Teman lebih berani bertanya/berpendapat"],
    ["Saya melihat teman saya lebih percaya diri mengikuti pembelajaran di kelas", "Teman lebih percaya diri di kelas"],
    ["Saya menjadi tahu apa yang saya bisa saya bantu untuk teman saya", "Tahu apa yang bisa dibantu untuk teman"],
  ],
};

const SENSOR = "*****";

const NAMA_INSTRUMEN = { guru: "Guru", kepsek: "Kepala Sekolah", ortu: "Orang Tua", siswa: "Peserta Didik", teman: "Teman PDBK" };

// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const flag = (k) => args.includes(k);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);

function gagal(pesan) {
  console.error(`\n✗ ${pesan}\n`);
  process.exit(1);
}

const periode = opt("--periode", null);
if (!periode) {
  gagal(
    "Sebutkan periodenya, mis.:\n  npm run data:sheet -- --periode 2026-s2 --dari-folder <folder berisi CSV jawaban>\n" +
      `  Periode yang dikenal: ${Object.keys(PERIODE).join(", ")} (lihat PERIODE di scripts/data-dari-sheet.mjs).`,
  );
}
if (!/^\d{4}-s[12]$/.test(periode)) gagal(`--periode harus berbentuk 2026-s1 / 2026-s2, bukan "${periode}"`);
const aturan = PERIODE[periode] ?? {};
const mulai = opt("--mulai", aturan.mulai);
const sampai = opt("--sampai", aturan.sampai);
const instrumen = aturan.instrumen ?? ["guru", "kepsek", "ortu", "siswa", "teman"];
if (!mulai || !sampai) {
  gagal(`Periode ${periode} belum punya rentang tanggal. Tambahkan di PERIODE (scripts/data-dari-sheet.mjs) atau pakai --mulai YYYY-MM-DD --sampai YYYY-MM-DD.`);
}
for (const [k, v] of [["--mulai", mulai], ["--sampai", sampai]]) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) gagal(`${k} harus berbentuk YYYY-MM-DD, bukan "${v}"`);
}
if (mulai > sampai) gagal(`--mulai (${mulai}) lebih besar dari --sampai (${sampai}).`);
const hanyaCek = flag("--cek");
const dariFolder = opt("--dari-folder", null);
// npm menjalankan skrip dari folder dashboard/; INIT_CWD = folder tempat perintah diketik.
const folderJawaban = dariFolder ? resolve(process.env.INIT_CWD ?? process.cwd(), dariFolder) : null;
if (folderJawaban && !(existsSync(folderJawaban) && statSync(folderJawaban).isDirectory())) {
  gagal(`Folder --dari-folder tidak ditemukan: ${folderJawaban}`);
}
const abaikanTakDikenal = flag("--abaikan-tak-dikenal");
const sumberManual = opt("--sumber", null);

function bacaEnv() {
  const env = {};
  const file = join(ROOT, ".env.local");
  if (existsSync(file)) {
    for (const baris of readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = baris.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
  return { ...env, ...process.env };
}
const env = bacaEnv();

// --- baca file CSV / JSON --------------------------------------------------------

/** CSV (RFC 4180: kutip ganda, koma & baris baru di dalam kutip) → daftar objek per baris. */
function bacaCsv(teks) {
  teks = teks.replace(/^\uFEFF/, "");
  const baris = [];
  let row = [];
  let field = "";
  let kutip = false;
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (kutip) {
      if (c === '"') {
        if (teks[i + 1] === '"') {
          field += '"';
          i++;
        } else kutip = false;
      } else field += c;
    } else if (c === '"') kutip = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && teks[i + 1] === "\n") i++;
      row.push(field);
      baris.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    baris.push(row);
  }
  const [header, ...isi] = baris.filter((r) => r.some((v) => v.trim() !== ""));
  if (!header) return [];
  return isi.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

/** Kata kunci nama file → instrumen. Urutan penting: nama file Teman PDBK juga memuat kata "PDBK". */
const POLA_FILE = [
  ["teman", /teman/],
  ["ortu", /orang ?tua|ortu/],
  ["kepsek", /kepala ?sekolah|kepsek/],
  ["guru", /guru/],
  ["siswa", /siswa|peserta ?didik|pdbk/],
];

function cariFile(dir, nama) {
  const semua = readdirSync(dir).filter((f) => /\.(csv|json)$/i.test(f));
  const cocok = semua.filter((f) => {
    const n = f.toLowerCase().replace(/[_\-.()]+/g, " ");
    return POLA_FILE.find(([, pola]) => pola.test(n))?.[0] === nama;
  });
  if (cocok.length > 1) gagal(`${NAMA_INSTRUMEN[nama]}: lebih dari satu file cocok di ${dir}: ${cocok.join(", ")}. Sisakan satu.`);
  return cocok[0] ? join(dir, cocok[0]) : null;
}

function bacaFile(file, nama) {
  const teks = readFileSync(file, "utf8");
  if (/\.json$/i.test(file)) return validasiBaris(JSON.parse(teks), nama);
  return bacaCsv(teks);
}

async function ambilApps(nama, tab) {
  const url = new URL(env.APPS_SCRIPT_URL);
  url.searchParams.set("sheet", tab);
  let terakhir;
  for (let coba = 1; coba <= 3; coba++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return validasiBaris(await res.json(), nama);
    } catch (e) {
      terakhir = e;
      console.warn(`  ! ${nama} ("${tab}") percobaan ${coba} gagal: ${e.message}`);
    }
  }
  gagal(`Tidak bisa mengambil tab "${tab}" (${nama}): ${terakhir?.message}. File data TIDAK diubah.`);
}

function validasiBaris(body, nama) {
  if (body && typeof body === "object" && !Array.isArray(body) && "error" in body) gagal(`${nama}: Apps Script menjawab error: ${body.error}`);
  if (!Array.isArray(body)) gagal(`${nama}: isi data bukan daftar baris (array).`);
  return body.filter((r) => r && typeof r === "object" && !Array.isArray(r));
}

const TAB = {
  guru: env.GURU_TAB || "Form Responses 1",
  kepsek: env.KEPSEK_TAB || "Form Responses 2",
  ortu: env.ORTU_TAB || "Form Responses 3",
  siswa: env.SISWA_TAB || "Form Responses 4",
  teman: env.TEMAN_TAB || null,
};

async function ambil(nama) {
  if (dariFolder) {
    const file = cariFile(folderJawaban, nama);
    if (!file) gagal(`${NAMA_INSTRUMEN[nama]}: file jawaban tidak ditemukan di ${dariFolder} (periode ${periode} memakai instrumen ini).`);
    return { baris: bacaFile(file, nama), asal: basename(file) };
  }
  if (!TAB[nama]) {
    gagal(`${NAMA_INSTRUMEN[nama]}: tidak ada tab di Google Sheet (isi TEMAN_TAB di .env.local), atau unduh CSV jawabannya lalu pakai --dari-folder.`);
  }
  return { baris: await ambilApps(nama, TAB[nama]), asal: `tab "${TAB[nama]}"` };
}

// --- tanggal pengisian ----------------------------------------------------------------

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const tglIndo = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${BULAN[m - 1]} ${y}`;
};
const pad = (n) => String(n).padStart(2, "0");
const keIso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
/** Tanggal (YYYY-MM-DD) di zona WIB dari waktu absolut (ms). */
const wib = (ms) => {
  const t = new Date(ms + 7 * 3600_000);
  return keIso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
};
const tanggalSah = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= 31 && y > 2000;

/**
 * Tanggal pengisian → { iso: "YYYY-MM-DD" } (WIB). Format yang dikenal:
 *   2026-08-04T23:53:36.000Z            (Apps Script / ISO dengan zona)
 *   2026/08/05 6:53:36 AM GMT+7         (Download responses .csv dari Google Form)
 *   2026-08-05 06:53:36                 (tanpa zona: dianggap WIB)
 *   5/8/2026 06:53:36                   (ekspor Sheet: hari/bulan atau bulan/hari → { ambigu })
 */
function tanggalIsi(teks) {
  const s = String(teks ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const ms = Date.parse(s);
    return Number.isNaN(ms) ? null : { iso: wib(ms) };
  }
  let m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(AM|PM)?\s*(?:(?:GMT|UTC)\s*([+-]\d{1,2})(?::?(\d{2}))?)?)?$/i);
  if (m) {
    const [, y, mo, d, h = "0", mi = "0", se = "0", ampm, zona, zonaMenit = "0"] = m;
    if (!tanggalSah(+y, +mo, +d)) return null;
    let jam = +h;
    if (ampm) jam = (+h % 12) + (/pm/i.test(ampm) ? 12 : 0);
    const offsetMenit = zona === undefined ? 7 * 60 : +zona * 60 + (zona.startsWith("-") ? -1 : 1) * +zonaMenit;
    return { iso: wib(Date.UTC(+y, +mo - 1, +d, jam, +mi, +se) - offsetMenit * 60_000) };
  }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/);
  if (m) {
    const [, a, b, y] = m.map(Number);
    return { ambigu: { dm: tanggalSah(y, b, a) ? keIso(y, b, a) : null, md: tanggalSah(y, a, b) ? keIso(y, a, b) : null } };
  }
  return null;
}

/** Saring baris ke rentang periode. Format hari/bulan vs bulan/hari diputuskan per file; bila tetap ragu dan hasilnya berbeda → berhenti. */
function saringPeriode(baris, nama) {
  const label = NAMA_INSTRUMEN[nama];
  if (!baris.length) return { dipakai: [], dilewati: 0, rentang: null };
  const kolomWaktu = Object.keys(baris[0]).find((h) => KOLOM_WAKTU.test(h.trim()));
  if (!kolomWaktu) gagal(`${label}: kolom waktu pengisian ("Timestamp"/"Cap waktu") tidak ditemukan — perlu untuk memisahkan periode.`);
  const tgl = baris.map((r, i) => {
    const t = tanggalIsi(r[kolomWaktu]);
    if (!t) gagal(`${label}: baris ${i + 2}, waktu pengisian "${r[kolomWaktu]}" tidak dikenali.`);
    return t;
  });
  const ambigu = tgl.filter((t) => t.ambigu);
  let pilih = "dm";
  if (ambigu.length) {
    const bisaDm = ambigu.every((t) => t.ambigu.dm);
    const bisaMd = ambigu.every((t) => t.ambigu.md);
    if (!bisaDm && !bisaMd) gagal(`${label}: format tanggal tidak konsisten di kolom "${kolomWaktu}".`);
    if (bisaDm !== bisaMd) pilih = bisaDm ? "dm" : "md";
    else {
      const masuk = (fmt) => ambigu.map((t) => t.ambigu[fmt] >= mulai && t.ambigu[fmt] <= sampai).join();
      if (masuk("dm") !== masuk("md")) {
        gagal(
          `${label}: tanggal seperti "${baris[0][kolomWaktu]}" bisa dibaca hari/bulan maupun bulan/hari dan hasil penyaringannya berbeda. ` +
            `Unduh CSV dari Google Form (Download responses), yang memakai format tahun/bulan/hari.`,
        );
      }
    }
  }
  const iso = tgl.map((t) => t.iso ?? t.ambigu[pilih]);
  const masukPeriode = (t) => t >= mulai && t <= sampai;
  const dipakai = baris.filter((_, i) => masukPeriode(iso[i]));
  const tglDipakai = iso.filter(masukPeriode).sort();
  return {
    dipakai,
    dilewati: baris.length - dipakai.length,
    rentang: tglDipakai.length ? [tglDipakai[0], tglDipakai.at(-1)] : null,
  };
}

// --- olah ---------------------------------------------------------------------

const rapikan = (s) => s.replace(/\s+/g, " ").trim();
const normal = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

function kolom(sheet, nama, kunci, { wajib = true } = {}) {
  const awalan = KOLOM[nama][kunci];
  const header = Object.keys(sheet[0] ?? {});
  const cocok = header.filter((h) => awalan.some((a) => rapikan(h).toLowerCase().startsWith(rapikan(a).toLowerCase())));
  if (cocok.length === 0 && !wajib) return null;
  if (cocok.length !== 1) {
    gagal(
      `${NAMA_INSTRUMEN[nama]}: kolom "${awalan[0]}…" ${cocok.length ? "cocok dengan lebih dari satu kolom" : "tidak ditemukan"}.\n` +
        `  Kolom yang ada:\n${header.map((h) => `    - ${JSON.stringify(h)}`).join("\n")}\n` +
        `  Bila judul pertanyaan di Google Form diubah, sesuaikan KOLOM di scripts/data-dari-sheet.mjs.`,
    );
  }
  return sheet.map((row) => rapikan(String(row[cocok[0]] ?? "")));
}

/** Buang isian kosong / tanda strip / "tidak ada". */
const bermakna = (s) => !!s && !/^[-.…]+$/.test(s) && !/^(n\/?a|tidak ada|kosong|null|none)$/i.test(s);

// --- sensor nama di jawaban isian -------------------------------------------
// Aturan di bawah dijalankan berurutan. Di akhir (juga dengan --cek) dicetak semua
// jawaban yang berubah DAN jawaban yang mungkin memuat nama tetapi tidak tersensor,
// agar diperiksa sebelum commit: aturan otomatis tidak mungkin sempurna.

const APOSTROF = /['’`ʼ]/g;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Huruf hias yang tidak dinormalkan NFKC: small caps (ᴅᴏᴅɪ) dan huruf kotak/lingkaran hitam (🅳). */
const SMALL_CAPS = new Map([..."ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘꞯʀꜱᴛᴜᴠᴡʏᴢ"].map((c, i) => [c, "abcdefghijklmnopqrstuvwyz"[i]]));
const HURUF_HIAS = /[\u{1D00}-\u{1D22}\u{0262}\u{026A}\u{0274}\u{0280}\u{028F}\u{0299}\u{029C}\u{029F}\u{A730}\u{A731}\u{A7AF}\u{1F150}-\u{1F169}\u{1F170}-\u{1F189}]/gu;
/** Bentuk biasa untuk dicocokkan: NFKC (𝙳𝚘𝚍𝚒, ｄｏｄｉ → Dodi) + huruf hias di atas. */
const biasakan = (s) =>
  s.replace(/([\u{1F130}-\u{1F189}])\uFE0F/gu, "$1").normalize("NFKC").replace(HURUF_HIAS, (c) => {
    const kode = c.codePointAt(0);
    if (kode >= 0x1f170) return String.fromCharCode(65 + kode - 0x1f170);
    if (kode >= 0x1f150) return String.fromCharCode(65 + kode - 0x1f150);
    return SMALL_CAPS.get(c) ?? c;
  });
/**
 * Pola kata utuh. Apostrof boleh ada/tidak di antara huruf (Mu'adz ↔ Muadz). Dengan `lentur`,
 * huruf terakhir boleh diulang dan boleh diberi "-nya" atau angka (dodiii, dodinya, dodi2).
 */
const polaKata = (daftar, flags = "giu", lentur = false) => {
  const pola = [...new Set(daftar)]
    .sort((a, b) => b.length - a.length)
    .map((frasa) =>
      frasa
        .split(/\s+/)
        .map((k) => [...k.replace(APOSTROF, "")])
        .filter((huruf) => huruf.length)
        .map((huruf) => {
          return huruf.map(escapeRe).join("['’`ʼ]?") + (lentur ? `${escapeRe(huruf.at(-1))}*` : "");
        })
        .join("\\s+"),
    )
    .filter(Boolean);
  return pola.length
    ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${pola.join("|")})${lentur ? "(?:nya|\\d+)?" : ""}(?![\\p{L}\\p{N}])`, flags)
    : null;
};
const daftarKata = (s) => s.trim().split(/\s+/);
const varianKapital = (k) => [k[0].toUpperCase() + k.slice(1), k.toUpperCase()];

/** Kata umum yang tidak pernah dianggap nama (huruf kecil). */
const KATA_UMUM = new Set(
  daftarKata(`
    sudah sdh udah udh telah lebih bisa dapat juga saya aku kami kita dia ia beliau mereka sangat sekali sekarang menjadi
    jadi mulai semakin makin tidak tdk belum blm masih sering selalu yang dan atau di ke dari dengan dgn untuk utk ini itu
    pun adalah merasa senang suka mau ingin sedang lagi ada akan karena krn sehingga agar supaya baik bagus hebat terima
    kasih alhamdulillah masyaallah insyaallah semoga sukses amin program layanan pendampingan belajar bermain sekolah kelas
    pelajaran mata nilai tugas rumah teman temen sahabat jauh temannya sekolahnya programnya kegiatannya didik
    terlihat tampak kini tambah mampu rajin aktif berani semangat percaya mandiri kecil sayang tercinta tersayang
    bahasa inggris sunda jawa arab indonesia seni budaya prakarya matematika pramuka olahraga agama makan bergizi gratis
    dinas pendidikan universitas negeri dasar menengah pertama free fire mobile legends game ekskul ekstrakurikuler
    upacara perpustakaan kantin lapangan istirahat allah kepsek wakasek luar biasa sepak bola voli seru banget insya
    masya lomba mewarnai pendamping khusus nama bernama namanya namaku named dipanggil atas oleh sebagai sendiri
    swastiastu maju masuk disebut proses pribadi keluarga seluruh segenap yayasan lembaga panitia tercantum tertulis gede`),
);
/** Sapaan & sebutan hubungan: bukan nama, juga saat tertulis di kolom "Nama". */
const SAPAAN = new Set(
  daftarKata(`
    ibu bapak bpk pak bu bunda ayah mama mamah papa papah umi abi ny nyonya tuan kak kakak adik dik om tante wali orang tua
    ortu orangtua ibunda ayahanda ibunya ayahnya bapaknya mamanya papanya anaknya anandanya putranya putrinya
    adiknya kakaknya gurunya kakek nenek mbah eyang opa oma paman pakde bude budhe mas mbak mba teh kang akang aa bang
    abang neng ustadz ustadzah ustaz ustazah ade adenya
    murid siswa siswi anak peserta guru kepala ananda an nak bin binti spd pd mpd sp`),
);
const bukanNama = (kata) => KATA_UMUM.has(kata.toLowerCase()) || SAPAAN.has(kata.toLowerCase());
/** Sapaan yang juga dipakai sebagai nama orang. */
const SAPAAN_NAMA = new Set(["umi", "abi", "ananda", "ade"]);
/**
 * Kata yang sering dipakai sebagai kata biasa ("putri saya", "hari raya", "bintang kelas") tetapi juga
 * nama: disensor hanya bila ditulis berhuruf kapital; yang berhuruf kecil masuk daftar "periksa juga".
 */
const AMBIGU = new Set(
  daftarKata(`
    putri putra indah raya hari bulan aman cinta sabar ikhlas iman adil damai mulia suci setia utama berkah amanah
    rezeki rizki cahaya bintang bunga langit bumi hujan angin embun pelangi early islam karunia syukur hidayah ikhtiar
    ramadhan jaya lestari agung rahmat rahmah`),
);
const SINGKATAN = new Set(
  daftarKata(`
    PDBK ABK GPK SD SMP SMA SMK MI MTS MA PAUD TK SDN SMPN SMAN SDM SLB UKS OSIS IEP PPI BK KBM RPP ATK
    IPA IPS PJOK PJOKR SBDP SBK PKN PPKN PAI TIK MTK BTQ KKA TKA OK DLL MBG UTS UAS PTS PAS ANBK AKM KIP PIP LKS
    HUT RI`),
);
const singkatan = (kata) => SINGKATAN.has(kata.toUpperCase());

// (1) Nama dari kolom "Nama …" SEMUA baris semua instrumen (semua periode) + REDACT_NAMES
// di .env.local. Orang tua menulis nama anaknya, teman menulis nama temannya: nama itu
// ada di kolom Nama baris lain. Kolom Nama hanya dipakai di memori, tidak pernah ditulis.
const KOLOM_NAMA = /^nama\b/i;
const kataNama = new Set();
const tanpaKolomNama = [];
function kumpulkanNama(baris, label) {
  const header = [...new Set(baris.flatMap((row) => Object.keys(row)))].filter((h) => KOLOM_NAMA.test(rapikan(h)));
  if (!header.length) {
    tanpaKolomNama.push(label);
    return;
  }
  for (const row of baris) {
    for (const h of header) {
      const isi = biasakan(String(row[h] ?? "")).replace(APOSTROF, "'");
      for (const k of isi.match(/\p{L}+(?:'\p{L}+)*/gu) ?? []) {
        const kata = k.toLowerCase();
        kataNama.add(kata);
        if (kata.includes("'")) for (const bagian of kata.split("'")) kataNama.add(bagian); // Al'Farizi → farizi
      }
    }
  }
}
let POLA_NAMA = null; // pasti nama: disensor, huruf apa pun
let POLA_NAMA_KAPITAL = null; // kata AMBIGU berkapital: disensor
let POLA_NAMA_AMBIGU = null; // kata AMBIGU berhuruf kecil: periksa juga
let POLA_NAMA_UMUM = null; // nama yang juga kata umum/sapaan (Bagus, Umi) berkapital: periksa juga
function siapkanPolaNama() {
  const dariEnv = (env.REDACT_NAMES ?? "")
    .split(",")
    .map((n) => biasakan(n).trim().toLowerCase())
    .filter((n) => /[\p{L}\p{N}]/u.test(n.replace(APOSTROF, "")));
  const kata = [...kataNama].filter((k) => k.replace(/'/g, "").length >= 3 && !singkatan(k));
  const ambigu = kata.filter((k) => !bukanNama(k) && AMBIGU.has(k));
  const umum = kata.filter((k) => bukanNama(k) && (!SAPAAN.has(k) || SAPAAN_NAMA.has(k)));
  POLA_NAMA = polaKata([...kata.filter((k) => !bukanNama(k) && !AMBIGU.has(k)), ...dariEnv], "giu", true);
  POLA_NAMA_KAPITAL = polaKata(ambigu.flatMap(varianKapital), "gu");
  POLA_NAMA_AMBIGU = polaKata(ambigu);
  POLA_NAMA_UMUM = polaKata(umum.flatMap(varianKapital), "gu");
}

/**
 * Jawaban bergaya judul ("Anak Saya Sudah Bisa") atau seluruhnya kapital: kapital bukan petunjuk
 * nama. Hanya kata umum yang dihitung, agar nama itu sendiri tidak membuat jawaban tampak "judul".
 */
function gayaJudul(teks) {
  if (!/\p{Ll}/u.test(teks)) return true;
  const kata = (teks.match(/\p{L}{3,}/gu) ?? []).filter(bukanNama);
  return kata.length >= 3 && kata.filter((k) => /^\p{Lu}/u.test(k)).length / kata.length >= 0.6;
}

// (2) Kata setelah pengantar dianggap nama, berikut kata berawalan kapital sesudahnya
// (nama lengkap, maks. 5 kata; pada jawaban bergaya judul hanya 1 kata):
//   - pengantar kuat ("an.", "a.n.", "a/n", "bernama", "namanya", "namaku", "nama saya", "atas nama",
//     "dipanggil", "named"; boleh diikuti ":", tanda kutip, "adalah"): kata berikutnya disensor apa
//     pun hurufnya, kecuali kata umum berhuruf kecil ("namanya juga") dan sapaan;
//   - "ananda" dan sapaan (bu, pak, si, dek, kak, mas, mbak, teh, kang, mbah, ust., dr., …): hanya bila
//     kata itu berawalan kapital dan bukan kata umum/singkatan ("Bu Guru", "Pak BK" dilewati).
/** Jabatan/profesi/kerabat yang wajar sesudah sapaan ("Pak Lurah", "Bu Bidan", "Mbah Kakung"): bukan nama, tetapi nama boleh menyusul ("Pak Haji *****"). */
const JABATAN = new Set(
  daftarKata(`
    pengawas wakil lurah camat bupati walikota gubernur menteri presiden kades kadus babinsa satpam kebun sopir supir ojek
    bidan dokter perawat psikolog terapis relawan pembina pelatih kyai kiai haji hajah hajjah dewan komite operator
    bendahara ketua literasi spesialis kakung uti sulung bungsu rt rw tu pkk kkn ppl word excel powerpoint office`),
);
const PENGANTAR_KUAT = new Set(
  "bernama|namanya|nama nya|namaku|nama saya|nama aku|nama anak saya|atas nama|dipanggil|named|a.n|a/n".split("|"),
);
const PENGANTAR_SAPAAN = daftarKata(`
  ananda ibu bu bunda bapak bpk pak si dik dek adik adek kakak kak mas mbak mba om tante teh kang akang aa bang abang
  neng mbah eyang nenek kakek opa oma paman pakde bude budhe ustadzah ustadz ustazah ustaz ust drg dr miss mrs mr ms an`);
const PENGANTAR = new RegExp(
  `(?<![\\p{L}\\p{N}])(${[...PENGANTAR_KUAT, ...PENGANTAR_SAPAAN]
    .sort((a, b) => b.length - a.length) // terpanjang dulu: "bunda" sebelum "bu"
    .map((p) => escapeRe(p).replace(/ /g, "\\s+") + (p === "a.n" || p === "a/n" ? "" : "(?![\\p{L}\\p{N}])"))
    .join("|")})`,
  "giu",
);
/** Pengantar yang boleh diikuti titik ("an.budi", "dr. Sari"); "Bu." / "Pak." biasanya akhir kalimat. */
const PENGANTAR_TITIK = new Set(["an", "a.n", "bpk", "ust", "dr", "drg", "mr", "mrs", "ms"]);
/** "dr"/"drg" tanpa titik sering berarti "dari": hanya dianggap gelar bila bertitik. */
const PENGANTAR_WAJIB_TITIK = new Set(["dr", "drg"]);
/** Pengantar kuat yang juga frasa biasa ("namanya juga", "dipanggil Allah", "atas nama Dinas …"). */
const PENGANTAR_KUAT_RAGU = new Set(["namanya", "nama nya", "dipanggil", "atas nama"]);
const PEMISAH_KUAT = /^(?:[\s:\-–—"“”'‘’(]|(?:adalah|ialah|yaitu)(?=[\s:]))*/iu;
function sensorPengantar(teks) {
  const judul = gayaJudul(teks);
  let hasil = "";
  let dari = 0;
  PENGANTAR.lastIndex = 0;
  for (let m; (m = PENGANTAR.exec(teks)); ) {
    const pengantar = m[1].toLowerCase().replace(/\s+/g, " ");
    let i = m.index + m[0].length;
    const titik = teks[i] === "." && PENGANTAR_TITIK.has(pengantar) ? 1 : 0;
    if (PENGANTAR_WAJIB_TITIK.has(pengantar) && !titik) continue;
    const kuat = PENGANTAR_KUAT.has(pengantar) || (pengantar === "an" && titik === 1);
    const spasi = teks.slice(i + titik).match(kuat ? PEMISAH_KUAT : /^\s*/)[0];
    if (!titik && !spasi && pengantar !== "a.n" && pengantar !== "a/n") continue; // bagian kata lain: "Budi", "masih"
    i += titik + spasi.length;
    const KATA = /^\p{L}+(?:['’`ʼ]\p{L}+)*/u;
    let pertama = teks.slice(i).match(KATA)?.[0];
    // Dilewati: jabatan/kerabat sesudah sapaan ("Pak Lurah", "Pak Haji *****") dan kata umum berhuruf kecil
    // sesudah pengantar kuat ("atas nama keluarga *****"); sesudah dilewati, hanya kata berkapital yang disensor.
    const lewati = (k) =>
      kuat
        ? /^\p{Ll}/u.test(k) && bukanNama(k)
        : JABATAN.has(k.toLowerCase()) || (/^(?:mbah|eyang)$/.test(pengantar) && /^putr[ia]$/i.test(k));
    let lewat = false;
    for (let jeda, n = 0; pertama && n < 3 && lewati(pertama) && (jeda = teks.slice(i + pertama.length).match(/^\s+/)); n++) {
      i += pertama.length + jeda[0].length;
      pertama = teks.slice(i).match(KATA)?.[0];
      lewat = true;
    }
    if (!pertama || lewati(pertama)) continue;
    const kapital = /^\p{Lu}/u.test(pertama);
    const umum = bukanNama(pertama) || singkatan(pertama);
    // Kata umum berkapital setelah pengantar kuat tetap nama ("bernama Bagus"), kecuali sapaan/singkatan;
    // untuk pengantar yang juga frasa biasa ("dipanggil Allah", "atas nama Dinas") hanya bila ada di kolom Nama.
    const namaUmum =
      kuat && kapital && !lewat && !SAPAAN.has(pertama.toLowerCase()) && !singkatan(pertama) &&
      (!PENGANTAR_KUAT_RAGU.has(pengantar) || (!judul && kataNama.has(pertama.toLowerCase())));
    if (umum && !namaUmum) continue;
    if ((!kuat || lewat) && !kapital) continue;
    // "dipanggil maju/oleh …", "atas nama pribadi/keluarga …": huruf kecil hanya nama bila ada ":"/kutip/"adalah"
    // atau "biasa/akrab dipanggil"; selebihnya cukup masuk "Periksa juga".
    if (!kapital && (pengantar === "dipanggil" || pengantar === "atas nama") && !/[:"“”'‘’(]|adalah|ialah|yaitu/iu.test(spasi) &&
      !/(?<![\p{L}\p{N}])(?:biasa|biasanya|akrab|suka)\s+$/iu.test(teks.slice(0, m.index))) continue;
    let akhir = i + pertama.length;
    for (let n = 0; n < (judul ? 0 : 4); n++) {
      const lanjut = teks.slice(akhir).match(/^\s+(\p{Lu}\p{L}*(?:['’`ʼ]\p{L}+)*)(?![\p{L}\p{N}])/u);
      if (!lanjut || bukanNama(lanjut[1]) || singkatan(lanjut[1])) break;
      akhir += lanjut[0].length;
    }
    hasil += teks.slice(dari, i) + SENSOR;
    dari = akhir;
    PENGANTAR.lastIndex = akhir;
  }
  return hasil + teks.slice(dari);
}

// (3) Nama yang diketik HURUF KAPITAL di tengah jawaban berhuruf kecil, mis.
// "Saya BUDI SANTOSO suka …": 2+ kata kapital berturut-turut yang bukan singkatan dan
// bukan kata umum ("SANGAT BAIK", "LUAR BIASA"), bila didahului penanda nama (saya, teman,
// sama, kasih, …), diikuti predikat (sudah, bisa, …) atau memuat nama dari kolom Nama.
// Jawaban yang seluruhnya kapital dilewati.
const KATA_KAPITAL = "\\p{Lu}{2,}(?:['’`ʼ]\\p{Lu}+)*";
const RANGKAIAN_KAPITAL = new RegExp(
  `(?<![\\p{L}\\p{N}])(?<!\\p{L}['’\`ʼ])${KATA_KAPITAL}(?:\\s+${KATA_KAPITAL})+(?![\\p{L}\\p{N}])(?!['’\`ʼ]\\p{L})`,
  "gu",
);
/** Kata sebelum rangkaian kapital yang menandakan nama orang ("saya DODI WIYANTO", "main sama DODI"). */
const KONTEKS_NAMA =
  /(?<![\p{L}\p{N}])(?:saya|sy|aku|kami|anak|anakku|teman|temanku|sahabat|dengan|dgn|sama|bareng|bersama|ananda|kasih|untuk|utk|kepada|buat|adik|adek|kakak|kak|dik|dek|bu|pak|ibu|bapak|nama|namanya|bernama)[\s,:'"‘’“”`(]*$/iu;
/** Predikat sesudah rangkaian kapital ("DODI WIYANTO sudah bisa"). */
const PREDIKAT_SESUDAH =
  /^[\s'"‘’“”`)]*(?:sudah|sdh|udah|udh|mau|bisa|jadi|menjadi|sekarang|kini|lebih|semakin|makin|mulai|sangat|senang|suka|tidak|tdk|belum|masih|sering|selalu|dapat|mampu|berani|adalah)(?![\p{L}\p{N}])/iu;
const namaDikenal = (k) => !!POLA_NAMA && ((POLA_NAMA.lastIndex = 0), POLA_NAMA.test(k));
function sensorKapital(teks) {
  if (!/\p{Ll}/u.test(teks)) return teks;
  return teks.replace(RANGKAIAN_KAPITAL, (rangkaian, awal, utuh) => {
    const kata = rangkaian.split(/\s+/);
    const miripNama = kata.map((k) => !singkatan(k) && !bukanNama(k));
    const keluar = [];
    for (let i = 0; i < kata.length; ) {
      let j = i;
      while (j < kata.length && miripNama[j]) j++;
      // Disensor bila memuat nama yang dikenal atau diapit penanda nama ("saya DODI WIYANTO", "DODI WIYANTO sudah");
      // "PERLU DITINGKATKAN", "PENCAK SILAT" dibiarkan (kata kapital tak dikenal tetap masuk "periksa juga").
      const penanda =
        (i === 0 && KONTEKS_NAMA.test(utuh.slice(0, awal))) ||
        (j === kata.length && PREDIKAT_SESUDAH.test(utuh.slice(awal + rangkaian.length)));
      if (j - i >= 2 && (penanda || kata.slice(i, j).some(namaDikenal))) {
        keluar.push(SENSOR);
        i = j;
      } else {
        keluar.push(kata[i]);
        i++;
      }
    }
    return keluar.join(" ");
  });
}

/**
 * Kata AMBIGU berkapital tetap dibiarkan hanya pada frasa biasa tertentu: "Putri saya", "Bintang kelas",
 * "Hari Raya", "Hari Guru", "Indah sekali", "Hari Senin", "bulan Ramadhan", "Masjid Agung", "tim Putri".
 * "Rizki kamu hebat", "Selamat Putri", "Cahaya kelas 4" tetap disensor.
 */
const FRASA_AMBIGU_BIASA = [
  [/^putr[ai]$/i, /^\s+(?:saya|sy|kami)(?![\p{L}\p{N}])/iu],
  [/^bintang$/i, /^\s+kelas(?![\p{L}\p{N}])/iu],
  [/^hari$/i, /^\s+(?:guru|santri|pahlawan|kartini|pendidikan|kemerdekaan|anak|ibu|bumi)(?![\p{L}\p{N}])/iu],
  [/^/, /^\s+(?:raya|senin|selasa|rabu|kamis|jum'?at|sabtu|minggu|sekali|banget)(?![\p{L}\p{N}])/iu],
];
const SEBELUM_AMBIGU_BIASA =
  /(?<![\p{L}\p{N}])(?:hari|bulan|peringatan|setiap|tiap|kebun|jalan|jl\.?|taman|masjid|palangka|indonesia|lagu|tim|regu|voli|pesantren|kilat|mbah|eyang)\s+$/iu;
const ambiguBiasa = (kata, sebelum, sesudah) =>
  SEBELUM_AMBIGU_BIASA.test(sebelum) || FRASA_AMBIGU_BIASA.some(([k, s]) => k.test(kata) && s.test(sesudah));

// --- daftar "periksa juga": petunjuk nama yang lolos semua aturan (teks tidak diubah) ---
/** Singkatan bertitik yang bukan akhir kalimat ("dr. Sari", "a.n. Budi"). */
const SINGKATAN_TITIK = new Set(daftarKata("dr drg ust an bpk pak bu ibu ms mr mrs sdr hj h ir prof st no dll dsb"));
function awalKalimat(teks, idx) {
  const mentah = teks.slice(0, idx);
  const sebelum = mentah.trimEnd();
  if (!sebelum || /\n\s*$/.test(mentah) || /[!?]$/.test(sebelum)) return true;
  if (!sebelum.endsWith(".") || /a\.n\.$/i.test(sebelum)) return false;
  const kata = sebelum.match(/(\p{L}+)\.$/u)?.[1]?.toLowerCase();
  return !(kata && SINGKATAN_TITIK.has(kata));
}
/** Pembuka yang biasanya langsung diikuti nama anak/teman: "alhamdulillah dodi sudah …", "anak saya dodi …". */
const PEMBUKA_NAMA =
  /(?<![\p{L}\p{N}])(?:alhamdulillah|masyaallah|masya allah|anak saya|anak kami|anakku|putra saya|putri saya|putraku|putriku|teman saya|temanku|adik saya)[\s,(]*$/iu;
/** Sapaan yang wajar diikuti kata biasa berhuruf kecil ("minum teh", "dijemput mbah setiap pagi"). */
const TANPA_PETUNJUK_KECIL = new Set(daftarKata("teh aa dr drg mbah eyang nenek kakek opa oma paman pakde bude budhe"));
const PENGANTAR_LEMAH_KECIL = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${PENGANTAR_SAPAAN.filter((p) => !TANPA_PETUNJUK_KECIL.has(p))
    .sort((a, b) => b.length - a.length)
    .join("|")})(?:\\.\\s*|\\s+)(\\p{Ll}\\p{L}{2,})`,
  "giu",
);
const PENGANTAR_KUAT_KECIL =
  /(?<![\p{L}\p{N}])(?:bernama|namanya|nama\s+nya|namaku|nama\s+saya|nama\s+aku|atas\s+nama|dipanggil|named|a\.n\.?|a\/n)(?![\p{L}\p{N}])[\s:\-–—"“”'‘’(]*(\p{Ll}\p{L}{2,})/giu;
/** Kata fungsi yang wajar sesudah "namanya" dsb. ("namanya juga anak-anak"). */
const FUNGSI = new Set(daftarKata("juga ini itu yang dan atau adalah ialah yaitu tidak belum sudah masih saya aku kami kita dia mereka anak sangat siapa apa"));
const KATA_SEBELUM_PREDIKAT = new RegExp(
  `(?<![\\p{L}\\p{N}])(\\p{L}{3,})\\)?\\s+(?:${daftarKata(`
    sudah sdh udah udh dah mau bisa bs jadi jd menjadi sekarang skrg kini lebih lbh semakin makin tambah mulai sangat sgt
    senang suka tidak tdk gak ga nggak gk belum blm masih sering selalu terlihat tampak dapat mampu berani mengalami adalah`).join("|")})(?![\\p{L}\\p{N}])`,
  "giu",
);
function petunjukNama(teks) {
  const alasan = [];
  const dariKolomNama = [
    ...((POLA_NAMA_AMBIGU && teks.match(POLA_NAMA_AMBIGU)) || []),
    ...((POLA_NAMA_UMUM && teks.match(POLA_NAMA_UMUM)) || []),
  ];
  if (dariKolomNama.length) alasan.push(`kata yang juga tertulis di kolom Nama: ${[...new Set(dariKolomNama)].join(", ")}`);
  const tandai = (judul, kata) => kata.length && alasan.push(`${judul}: ${[...new Set(kata)].join(", ")}`);
  if (gayaJudul(teks)) {
    const isi = (teks.match(/\p{L}{3,}/gu) ?? []).filter((k) => !bukanNama(k) && !singkatan(k));
    if (isi.length) alasan.push(/\p{Ll}/u.test(teks) ? "huruf kapital tiap kata (periksa manual)" : "seluruhnya huruf kapital (periksa manual)");
    return alasan;
  }
  const kapital = [];
  for (const m of teks.matchAll(/(?<![\p{L}\p{N}])\p{Lu}\p{L}*(?:['’`ʼ]\p{L}+)*/gu)) {
    const kata = m[0];
    if (kata.replace(APOSTROF, "").length < 3 || awalKalimat(teks, m.index)) continue;
    if (bukanNama(kata) || singkatan(kata)) continue;
    kapital.push(kata);
  }
  tandai("kata berhuruf kapital", kapital);
  const kecil = [];
  // Flag "i" membuat \p{Ll} juga cocok dengan huruf kapital: periksa huruf pertamanya sendiri.
  const hurufKecil = (k) => /^\p{Ll}/u.test(k);
  for (const m of teks.matchAll(PENGANTAR_LEMAH_KECIL)) if (hurufKecil(m[1]) && !bukanNama(m[1])) kecil.push(m[1]);
  for (const m of teks.matchAll(PENGANTAR_KUAT_KECIL)) {
    if (hurufKecil(m[1]) && !FUNGSI.has(m[1].toLowerCase()) && !SAPAAN.has(m[1].toLowerCase())) kecil.push(m[1]);
  }
  tandai("mungkin nama berhuruf kecil setelah sapaan/\"namanya\"", kecil);
  const awal = [];
  for (const m of teks.matchAll(KATA_SEBELUM_PREDIKAT)) {
    const kata = m[1];
    if (bukanNama(kata) || singkatan(kata)) continue;
    if (awalKalimat(teks, m.index) || PEMBUKA_NAMA.test(teks.slice(0, m.index))) awal.push(kata);
  }
  tandai("mungkin nama sebelum \"sudah/bisa/…\"", awal);
  const kurung = [];
  for (const m of teks.matchAll(/\((\p{L}{3,})\)/gu)) if (!bukanNama(m[1]) && !singkatan(m[1])) kurung.push(m[1]);
  tandai("kata dalam kurung", kurung);
  return alasan;
}

/** Frasa tetap yang memuat kata yang juga nama: kata kolom Nama di dalamnya dibiarkan ("Idul Fitri", "Allahu Akbar", "surat Yasin"). */
const FRASA_TETAP =
  /(?<![\p{L}\p{N}])(?:i(?:e)?dul\s+(?:fitri|adha)|allahu\s+akbar|nabi\s+muhammad|tut\s+wuri\s+handayani|doa\s+restu|puji\s+(?:syukur|tuhan)|gembira\s+ria|ridh?[oa]\s+allah|hafiz\s+(?:al-?)?qur'?an|(?:surat|surah)\s+(?:a[lrnsdtz]-)?(?:yasin|yusuf|maryam|ibrahim|luqman|lukman|muhammad|rahman|fajr|nur|kautsar|ikhlas|yunus|kahfi|imran|insan))(?![\p{L}\p{N}])/giu;
/** Ganti nama dengan SENSOR, kecuali yang seluruhnya berada di dalam frasa tetap atau yang `boleh` dibiarkan. */
function gantiNama(teks, pola, boleh = () => false) {
  const tetap = [...teks.matchAll(FRASA_TETAP)].map((m) => [m.index, m.index + m[0].length]);
  return teks.replace(pola, (kata, i, s) =>
    boleh(kata, i, s) || tetap.some(([a, b]) => i >= a && i + kata.length <= b) ? kata : SENSOR,
  );
}
const catatanSensor = [];
const perluDicek = [];
function terapkanAturan(teks) {
  let hasil = sensorPengantar(teks);
  hasil = sensorKapital(hasil);
  if (POLA_NAMA) hasil = gantiNama(hasil, POLA_NAMA);
  if (POLA_NAMA_KAPITAL) {
    hasil = gantiNama(hasil, POLA_NAMA_KAPITAL, (kata, i, s) => ambiguBiasa(kata, s.slice(0, i), s.slice(i + kata.length)));
  }
  return hasil.replace(/\*{5}(?:\s+\*{5})+/g, SENSOR); // "***** *****" → "*****"
}
function sensor(teks, label) {
  // Huruf khusus (𝙳𝚘𝚍𝚒, ｆｕｌｌ, ᴅᴏᴅɪ) dicocokkan dalam bentuk biasa. Teks asli tetap dipakai
  // bila tidak ada yang disensor; bila ada, teks yang tampil ikut berhuruf biasa.
  const biasa = biasakan(teks);
  let hasil = terapkanAturan(biasa);
  if (hasil === biasa) hasil = teks;
  if (hasil !== teks) catatanSensor.push({ label, sebelum: teks, sesudah: hasil });
  const alasan = petunjukNama(biasakan(hasil).replaceAll(SENSOR, "•")); // • memisahkan, bukan huruf
  if (alasan.length) perluDicek.push({ label, teks: hasil, alasan });
  return hasil;
}

/** Jawaban isian satu kolom: buang yang kosong, lalu sensor nama. */
function isian(sheet, nama, kunci, label) {
  const hasil = [];
  for (const v of kolom(sheet, nama, kunci)) {
    if (bermakna(v)) hasil.push(sensor(v, `${label} #${hasil.length + 1}`));
  }
  return hasil;
}

const takDikenal = [];
/** Hitung pemilih tiap opsi. Jawaban checkbox tidak dipecah per koma karena teks opsi bisa memuat koma. */
function hitungOpsi(jawaban, daftar, label) {
  // Opsi terpanjang dicocokkan dulu, agar opsi yang menjadi bagian dari opsi lain tidak salah hitung.
  const urut = daftar.map(([teks], i) => ({ i, o: normal(teks) })).sort((a, b) => b.o.length - a.o.length);
  const jumlah = daftar.map(() => 0);
  for (const j of jawaban) {
    let sisa = normal(j);
    if (!sisa) continue;
    for (const { i, o } of urut) {
      if (sisa.includes(o)) {
        jumlah[i]++;
        sisa = sisa.replace(o, "");
      }
    }
    if (sisa.length > 3) takDikenal.push(`${label}: "${j}"`);
  }
  return daftar.map(([opsi, singkat], i) => ({ opsi, singkat, jumlah: jumlah[i] }));
}

/** Pecah jawaban centang-banyak: "Kelas 2, Kelas 3" (Apps Script) atau "Kelas 2;Kelas 3" (CSV unduhan Form). Label kelas tidak memuat koma/titik koma. */
const pisahKoma = (v) => v.split(/[,;]/).map((s) => s.trim()).filter(Boolean);

function frekuensi(nilai) {
  const m = new Map();
  for (const v of nilai) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m].map(([label, jumlah]) => ({ label, jumlah }));
}
const urutKelas = (a, b) => {
  const na = a.label.match(/^kelas\s+(\d+)/i)?.[1];
  const nb = b.label.match(/^kelas\s+(\d+)/i)?.[1];
  if (na && nb) return Number(na) - Number(nb);
  if (na || nb) return na ? -1 : 1;
  return a.label.localeCompare(b.label, "id");
};
/** Satu responden bisa mencentang beberapa kelas: dihitung di setiap kelas. */
const sebaranKelas = (nilai) =>
  frekuensi(nilai.flatMap(pisahKoma)).sort(urutKelas).map((r) => ({ kelas: r.label, jumlah: r.jumlah }));

// --- tulis --------------------------------------------------------------------

const q = (s) => JSON.stringify(s);
const tulisOpsi = (rows) => rows.map((o) => `      { opsi: ${q(o.opsi)}, singkat: ${q(o.singkat)}, jumlah: ${o.jumlah} },`).join("\n");
const tulisTeks = (rows) => rows.map((t) => `      ${q(t)},`).join("\n");
const tulisKelas = (rows) => rows.map((k) => `      { kelas: ${q(k.kelas)}, jumlah: ${k.jumlah} },`).join("\n");

function isiFile(d, sumber) {
  const nama = `DATA_${periode.toUpperCase().replace("-", "_")}`;
  const [tahun, sem] = periode.split("-s");
  const siswaKelas = d.siswa.sebaranKelas ? `    sebaranKelas: [\n${tulisKelas(d.siswa.sebaranKelas)}\n    ],\n` : "";
  const teman = d.teman
    ? `  teman: {
    totalResponden: ${d.teman.totalResponden},
    sebaranKelas: [
${tulisKelas(d.teman.sebaranKelas)}
    ],
    perkembangan: [
${tulisOpsi(d.teman.perkembangan)}
    ],
    halDisukai: [
${tulisTeks(d.teman.halDisukai)}
    ],
  },
`
    : "";
  return `// Data survei periode ${tahun} Semester ${sem} (${instrumen.length} instrumen).
//
// SUMBER: ${sumber}
// Hanya jawaban yang diisi ${tglIndo(mulai)} – ${tglIndo(sampai)} (WIB); jawaban
// di luar rentang itu milik periode lain. Dibuat oleh \`npm run data:sheet\`
// (scripts/data-dari-sheet.mjs). Nama di jawaban isian disensor menjadi "${SENSOR}".
//
// CARA UPDATE: jalankan lagi \`npm run data:sheet -- --periode ${periode} …\`, atau
// ubah angka/teks di bawah secara manual, lalu commit & push (Vercel otomatis
// deploy ulang). Persentase, urutan, dan label pendek dihitung otomatis (lihat
// instrumen-2026.ts). Panduan lengkap: DOKUMENTASI-DATA.md.

import { buatData2026 } from "./instrumen-2026";

export const ${nama} = buatData2026({
  guru: {
    totalResponden: ${d.guru.totalResponden},
    sebaranKelas: [
${tulisKelas(d.guru.sebaranKelas)}
    ],
    keterampilan: [
${tulisOpsi(d.guru.keterampilan)}
    ],
    kebutuhanPendampingan: [
${tulisTeks(d.guru.kebutuhanPendampingan)}
    ],
  },
  kepsek: {
    totalResponden: ${d.kepsek.totalResponden},
    sebaranJenjang: [
${d.kepsek.sebaranJenjang.map((k) => `      { jenjang: ${q(k.jenjang)}, jumlah: ${k.jumlah} },`).join("\n")}
    ],
    dampakProgram: [
${tulisOpsi(d.kepsek.dampakProgram)}
    ],
    saran: [
${tulisTeks(d.kepsek.saran)}
    ],
  },
  ortu: {
    totalResponden: ${d.ortu.totalResponden},
    manfaat: [
${tulisOpsi(d.ortu.manfaat)}
    ],
    testimoni: [
${tulisTeks(d.ortu.testimoni)}
    ],
  },
  siswa: {
    totalResponden: ${d.siswa.totalResponden},
${siswaKelas}    pengalamanBelajar: [
${tulisOpsi(d.siswa.pengalamanBelajar)}
    ],
    halDisukai: [
${tulisTeks(d.siswa.halDisukai)}
    ],
  },
${teman}});
`;
}

// --- jalankan -------------------------------------------------------------------

for (const n of ["guru", "kepsek", "ortu", "siswa"]) {
  if (!instrumen.includes(n)) gagal(`Periode ${periode}: instrumen ${NAMA_INSTRUMEN[n]} wajib ada di format data 2026.`);
}
if (!dariFolder && !env.APPS_SCRIPT_URL) {
  gagal("APPS_SCRIPT_URL belum diisi di dashboard/.env.local (lihat .env.example), atau pakai --dari-folder <folder berisi CSV jawaban>.");
}
console.log(dariFolder ? `Membaca jawaban dari folder ${dariFolder} …` : "Mengambil jawaban terbaru dari Google Sheet …");
console.log(`Periode ${periode}: jawaban ${tglIndo(mulai)} – ${tglIndo(sampai)} (WIB)\n`);

const sheet = {};
for (const n of instrumen) {
  const { baris, asal } = await ambil(n);
  kumpulkanNama(baris, NAMA_INSTRUMEN[n]);
  const { dipakai, dilewati, rentang } = saringPeriode(baris, n);
  console.log(
    `  ${NAMA_INSTRUMEN[n].padEnd(15)} ${String(dipakai.length).padStart(3)} jawaban dipakai` +
      (rentang ? ` (diisi ${tglIndo(rentang[0])} – ${tglIndo(rentang[1])})` : "") +
      (dilewati ? `, ${dilewati} di luar periode dilewati` : "") +
      `  ← ${asal}`,
  );
  if (dipakai.length === 0) gagal(`${NAMA_INSTRUMEN[n]}: 0 jawaban dalam rentang periode ${periode}. File data TIDAK diubah.`);
  sheet[n] = dipakai;
}
// Kolom Nama instrumen lain di folder yang sama (mis. Teman PDBK saat membuat 2026 S1) ikut
// dipakai untuk sensor nama; jawabannya sendiri tidak dihitung.
if (dariFolder) {
  for (const n of Object.keys(NAMA_INSTRUMEN).filter((n) => !instrumen.includes(n))) {
    const file = cariFile(folderJawaban, n);
    if (file) kumpulkanNama(bacaFile(file, n), NAMA_INSTRUMEN[n]);
  }
}
siapkanPolaNama();
if (tanpaKolomNama.length) {
  console.warn(`\n⚠ Kolom "Nama" tidak ditemukan di: ${tanpaKolomNama.join(", ")}. Nama dari instrumen itu tidak ikut disensor otomatis.`);
}

const kelasSiswa = kolom(sheet.siswa, "siswa", "kelas", { wajib: false })?.filter(Boolean) ?? [];
const data = {
  guru: {
    totalResponden: sheet.guru.length,
    sebaranKelas: sebaranKelas(kolom(sheet.guru, "guru", "kelas")),
    keterampilan: hitungOpsi(kolom(sheet.guru, "guru", "keterampilan"), OPSI.keterampilan, "Guru · keterampilan"),
    kebutuhanPendampingan: isian(sheet.guru, "guru", "kebutuhan", "Guru · kebutuhan"),
  },
  kepsek: {
    totalResponden: sheet.kepsek.length,
    sebaranJenjang: frekuensi(kolom(sheet.kepsek, "kepsek", "jenjang"))
      .sort((a, b) => b.jumlah - a.jumlah || a.label.localeCompare(b.label, "id"))
      .map((r) => ({ jenjang: r.label, jumlah: r.jumlah })),
    dampakProgram: hitungOpsi(kolom(sheet.kepsek, "kepsek", "dampak"), OPSI.dampak, "Kepsek · dampak"),
    saran: isian(sheet.kepsek, "kepsek", "saran", "Kepsek · saran"),
  },
  ortu: {
    totalResponden: sheet.ortu.length,
    manfaat: hitungOpsi(kolom(sheet.ortu, "ortu", "manfaat"), OPSI.manfaat, "Ortu · manfaat"),
    testimoni: isian(sheet.ortu, "ortu", "testimoni", "Ortu · testimoni"),
  },
  siswa: {
    totalResponden: sheet.siswa.length,
    // Pertanyaan "Kelas" tidak wajib & baru ada mulai 2026 S2: grafik kelas hanya dibuat bila ada isinya.
    sebaranKelas: kelasSiswa.length ? sebaranKelas(kelasSiswa) : undefined,
    pengalamanBelajar: hitungOpsi(kolom(sheet.siswa, "siswa", "pengalaman"), OPSI.pengalaman, "Siswa · pengalaman"),
    halDisukai: isian(sheet.siswa, "siswa", "disukai", "Peserta Didik · hal disukai"),
  },
  teman: sheet.teman
    ? {
        totalResponden: sheet.teman.length,
        sebaranKelas: sebaranKelas(kolom(sheet.teman, "teman", "kelas")),
        perkembangan: hitungOpsi(kolom(sheet.teman, "teman", "perkembangan"), OPSI.perkembangan, "Teman PDBK · perkembangan"),
        halDisukai: isian(sheet.teman, "teman", "disukai", "Teman PDBK · hal disukai"),
      }
    : undefined,
};

const persen = (j, t) => (t ? Math.round((j / t) * 100) : 0);
const tampilKelas = (rows) => rows.map((k) => `${k.kelas.replace(/^Kelas\s*/i, "K")}:${k.jumlah}`).join("  ");
console.log("");
for (const [nama, bagian, opsi, kelas] of [
  ["Guru", data.guru, data.guru.keterampilan, data.guru.sebaranKelas],
  ["Kepala Sekolah", data.kepsek, data.kepsek.dampakProgram, null],
  ["Orang Tua", data.ortu, data.ortu.manfaat, null],
  ["Peserta Didik", data.siswa, data.siswa.pengalamanBelajar, data.siswa.sebaranKelas],
  ...(data.teman ? [["Teman PDBK", data.teman, data.teman.perkembangan, data.teman.sebaranKelas]] : []),
]) {
  console.log(`${nama}: ${bagian.totalResponden} responden${kelas ? `  | kelas ${tampilKelas(kelas)}` : ""}`);
  if (nama === "Kepala Sekolah") console.log(`   jenjang: ${data.kepsek.sebaranJenjang.map((j) => `${j.jenjang}:${j.jumlah}`).join("  ")}`);
  for (const o of opsi) console.log(`   ${String(o.jumlah).padStart(3)} (${String(persen(o.jumlah, bagian.totalResponden)).padStart(3)}%)  ${o.singkat}`);
}
console.log(
  `\nJawaban isian: ${data.guru.kebutuhanPendampingan.length} kebutuhan, ${data.kepsek.saran.length} saran, ` +
    `${data.ortu.testimoni.length} testimoni, ${data.siswa.halDisukai.length} hal disukai (peserta didik)` +
    (data.teman ? `, ${data.teman.halDisukai.length} hal disukai (teman)` : "") +
    `; ${catatanSensor.length} jawaban disensor namanya.`,
);
if (catatanSensor.length) {
  console.log(`\nSensor nama — PERIKSA bahwa yang tersensor memang nama (dan tidak ada nama yang lolos):`);
  for (const c of catatanSensor) console.log(`   ${c.label}\n     asli : ${c.sebelum}\n     jadi : ${c.sesudah}`);
}
if (perluDicek.length) {
  console.log(`\nPeriksa juga — ${perluDicek.length} jawaban mungkin memuat nama yang TIDAK tersensor (bila benar nama, tambahkan ke REDACT_NAMES di .env.local):`);
  for (const c of perluDicek) console.log(`   ${c.label}  [${c.alasan.join("; ")}]\n     ${c.teks}`);
}

if (takDikenal.length) {
  console.warn(`\n⚠ ${takDikenal.length} jawaban pilihan tidak cocok dengan daftar OPSI (opsi di Form diubah, atau isian "Lainnya"):`);
  for (const t of takDikenal) console.warn(`   - ${t}`);
  if (!abaikanTakDikenal) {
    gagal("Sesuaikan OPSI di scripts/data-dari-sheet.mjs, atau jalankan dengan --abaikan-tak-dikenal. File data TIDAK diubah.");
  }
}

if (hanyaCek) {
  console.log("\n(--cek) File data tidak diubah.");
} else {
  const tanggal = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
  const sumber =
    sumberManual ??
    (dariFolder ? `file jawaban Google Form (Download responses .csv), diambil ${tanggal}.` : `Google Sheet (lewat Apps Script), diambil ${tanggal}.`);
  const out = join(ROOT, "src", "data", `${periode}.ts`);
  writeFileSync(out, isiFile(data, sumber), "utf8");
  console.log(`\n✓ Ditulis: src/data/${periode}.ts`);
  const index = readFileSync(join(ROOT, "src", "data", "index.ts"), "utf8");
  if (!index.includes(`"${periode}"`)) {
    console.log(`  ! Periode ${periode} belum terdaftar di src/data/index.ts — tambahkan agar muncul di menu (lihat DOKUMENTASI-DATA.md).`);
  }
  console.log("  Langkah berikut: periksa perubahan (git diff) terutama sensor nama, `npm run build`, lalu commit & push.");
}
