#!/usr/bin/env node
// Buat ulang file data periode (mis. src/data/2026-s1.ts) dari respons
// terbaru di Google Sheet, lewat Apps Script Web App yang sama dengan dulu.
//
//   npm run data:sheet                          ambil dari Google Sheet → tulis src/data/2026-s1.ts
//   npm run data:sheet -- --periode 2026-s2     tulis ke src/data/2026-s2.ts (daftarkan juga di src/data/index.ts)
//   npm run data:sheet -- --cek                 hanya tampilkan ringkasan, file tidak diubah
//   npm run data:sheet -- --dari-folder <dir>   baca guru.json, kepsek.json, ortu.json, siswa.json (tanpa internet)
//   npm run data:sheet -- --abaikan-tak-dikenal lanjut walau ada jawaban pilihan yang tidak dikenali
//
// Pengaturan dibaca dari dashboard/.env.local (tidak ikut di-commit):
//   APPS_SCRIPT_URL=https://script.google.com/macros/s/.../exec
//   GURU_TAB, KEPSEK_TAB, ORTU_TAB, SISWA_TAB  nama tab (bawaan "Form Responses 1".."4")
//   REDACT_NAMES=nama1,nama2                    nama tambahan yang disensor di jawaban isian
//
// Skrip ini SENGAJA berhenti dengan pesan jelas bila kolom/opsi di Google Form
// berubah (penyebab statistik 2026 dulu kosong), alih-alih diam-diam menulis 0.
// Setelah menjalankan: periksa perubahan (git diff), `npm run build`, lalu commit & push.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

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
    pengalaman: ["Pengalaman belajar"],
    disukai: ["Hal yang paling saya sukai"],
  },
};

/** Opsi tiap pertanyaan pilihan (checkbox): teks persis seperti di Form + label pendek untuk kartu ringkasan. */
const OPSI = {
  keterampilan: [
    ["Saya dapat bekerja sama dengan orang tua dalam mendukung pembelajaran peserta didik", "Bekerja sama dengan orang tua"],
    ["Saya dapat mengidentifikasi kebutuhan belajar peserta didik berkebutuhan khusus", "Mengidentifikasi kebutuhan belajar PDBK"],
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
};

/** Nama yang selalu disensor di jawaban isian. Nama lain: REDACT_NAMES di .env.local (tidak ikut ke GitHub). */
const NAMA_DISENSOR = ["rafif"];
const SENSOR = "*****";

// ---------------------------------------------------------------------------

const args = process.argv.slice(2);
const flag = (k) => args.includes(k);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const periode = opt("--periode", "2026-s1");
const hanyaCek = flag("--cek");
const dariFolder = opt("--dari-folder", null);
const abaikanTakDikenal = flag("--abaikan-tak-dikenal");

if (!/^\d{4}-s[12]$/.test(periode)) gagal(`--periode harus berbentuk 2026-s1 / 2026-s2, bukan "${periode}"`);

function gagal(pesan) {
  console.error(`\n✗ ${pesan}\n`);
  process.exit(1);
}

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

// --- ambil data ---------------------------------------------------------------

async function ambilTab(nama, tab) {
  if (dariFolder) {
    const file = join(resolve(dariFolder), `${nama}.json`);
    if (!existsSync(file)) gagal(`File ${file} tidak ada.`);
    return validasiSheet(JSON.parse(readFileSync(file, "utf8")), nama);
  }
  const url = new URL(env.APPS_SCRIPT_URL);
  url.searchParams.set("sheet", tab);
  let terakhir;
  for (let coba = 1; coba <= 3; coba++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return validasiSheet(await res.json(), nama);
    } catch (e) {
      terakhir = e;
      console.warn(`  ! ${nama} ("${tab}") percobaan ${coba} gagal: ${e.message}`);
    }
  }
  gagal(`Tidak bisa mengambil tab "${tab}" (${nama}): ${terakhir?.message}. File data TIDAK diubah.`);
}

function validasiSheet(body, nama) {
  if (body && typeof body === "object" && !Array.isArray(body) && "error" in body) gagal(`${nama}: Apps Script menjawab error: ${body.error}`);
  if (!Array.isArray(body)) gagal(`${nama}: respons bukan daftar baris (array).`);
  return body.filter((r) => r && typeof r === "object" && !Array.isArray(r));
}

// --- olah ---------------------------------------------------------------------

const rapikan = (s) => s.replace(/\s+/g, " ").trim();
const normal = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

function kolom(sheet, nama, kunci) {
  const awalan = KOLOM[nama][kunci];
  const header = Object.keys(sheet[0] ?? {});
  const cocok = header.filter((h) => awalan.some((a) => rapikan(h).toLowerCase().startsWith(rapikan(a).toLowerCase())));
  if (cocok.length !== 1) {
    gagal(
      `${nama}: kolom "${awalan[0]}…" ${cocok.length ? "cocok dengan lebih dari satu kolom" : "tidak ditemukan"}.\n` +
        `  Kolom yang ada di sheet:\n${header.map((h) => `    - ${JSON.stringify(h)}`).join("\n")}\n` +
        `  Bila judul pertanyaan di Google Form diubah, sesuaikan KOLOM di scripts/data-dari-sheet.mjs.`,
    );
  }
  return sheet.map((row) => rapikan(String(row[cocok[0]] ?? "")));
}

/** Buang isian kosong / tanda strip / "tidak ada". */
const bermakna = (s) => !!s && !/^[-.…]+$/.test(s) && !/^(n\/?a|tidak ada|kosong|null|none)$/i.test(s);

const namaSensor = [...new Set([...NAMA_DISENSOR, ...(env.REDACT_NAMES ?? "").split(",")].map((n) => n.trim().toLowerCase()).filter(Boolean))];
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const POLA_NAMA = namaSensor.length
  ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${namaSensor.map(escapeRe).join("|")})(?![\\p{L}\\p{N}])`, "giu")
  : null;
// Kata setelah "ananda", "an.", "bernama", "namanya" dianggap nama.
const POLA_PENGANTAR = /(?<![\p{L}\p{N}])(ananda|an\.|bernama|namanya)(\s*)(\p{L}+)/giu;
let jumlahSensor = 0;
function sensor(teks) {
  let hasil = teks.replace(POLA_PENGANTAR, (_, a, spasi) => `${a}${spasi || (a.endsWith(".") ? "" : " ")}${SENSOR}`);
  if (POLA_NAMA) hasil = hasil.replace(POLA_NAMA, SENSOR);
  if (hasil !== teks) jumlahSensor++;
  return hasil;
}
const isian = (nilai) => nilai.filter(bermakna).map(sensor);

const takDikenal = [];
/** Hitung pemilih tiap opsi. Jawaban checkbox tidak dipecah per koma karena teks opsi bisa memuat koma. */
function hitungOpsi(jawaban, daftar, label) {
  const opsiNormal = daftar.map(([teks]) => normal(teks));
  const jumlah = daftar.map(() => 0);
  for (const j of jawaban) {
    let sisa = normal(j);
    if (!sisa) continue;
    opsiNormal.forEach((o, i) => {
      if (sisa.includes(o)) {
        jumlah[i]++;
        sisa = sisa.replace(o, "");
      }
    });
    if (sisa.length > 3) takDikenal.push(`${label}: "${j}"`);
  }
  return daftar.map(([opsi, singkat], i) => ({ opsi, singkat, jumlah: jumlah[i] }));
}

/** Pecah jawaban "Kelas 2, Kelas 3" (label kelas tidak memuat koma). */
const pisahKoma = (v) => v.split(",").map((s) => s.trim()).filter(Boolean);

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

// --- tulis --------------------------------------------------------------------

const q = (s) => JSON.stringify(s);
const tulisOpsi = (rows) => rows.map((o) => `      { opsi: ${q(o.opsi)}, singkat: ${q(o.singkat)}, jumlah: ${o.jumlah} },`).join("\n");
const tulisTeks = (rows) => rows.map((t) => `      ${q(t)},`).join("\n");

function isiFile(d, sumber) {
  const nama = `DATA_${periode.toUpperCase().replace("-", "_")}`;
  const [tahun, sem] = periode.split("-s");
  return `// Data survei periode ${tahun} Semester ${sem} (4 instrumen).
//
// SUMBER: ${sumber}
// Dibuat oleh \`npm run data:sheet\` (scripts/data-dari-sheet.mjs). Nama di
// jawaban isian disensor menjadi "${SENSOR}".
//
// CARA UPDATE: jalankan lagi \`npm run data:sheet\`, atau ubah angka/teks di
// bawah secara manual, lalu commit & push (Vercel otomatis deploy ulang).
// Persentase, urutan, dan label pendek dihitung otomatis (lihat
// instrumen-2026.ts). Panduan lengkap: DOKUMENTASI-DATA.md.

import { buatData2026 } from "./instrumen-2026";

export const ${nama} = buatData2026({
  guru: {
    totalResponden: ${d.guru.totalResponden},
    sebaranKelas: [
${d.guru.sebaranKelas.map((k) => `      { kelas: ${q(k.kelas)}, jumlah: ${k.jumlah} },`).join("\n")}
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
    pengalamanBelajar: [
${tulisOpsi(d.siswa.pengalamanBelajar)}
    ],
    halDisukai: [
${tulisTeks(d.siswa.halDisukai)}
    ],
  },
});
`;
}

// --- jalankan -------------------------------------------------------------------

if (!dariFolder && !env.APPS_SCRIPT_URL) {
  gagal("APPS_SCRIPT_URL belum diisi di dashboard/.env.local (lihat .env.example).");
}
console.log(dariFolder ? `Membaca data dari folder ${dariFolder} …` : "Mengambil respons terbaru dari Google Sheet …");

const [guru, kepsek, ortu, siswa] = await Promise.all([
  ambilTab("guru", env.GURU_TAB || "Form Responses 1"),
  ambilTab("kepsek", env.KEPSEK_TAB || "Form Responses 2"),
  ambilTab("ortu", env.ORTU_TAB || "Form Responses 3"),
  ambilTab("siswa", env.SISWA_TAB || "Form Responses 4"),
]);
for (const [nama, sheet] of Object.entries({ guru, kepsek, ortu, siswa })) {
  if (sheet.length === 0) gagal(`Tab ${nama} kosong (0 respons). File data TIDAK diubah.`);
}

const data = {
  guru: {
    totalResponden: guru.length,
    // Satu guru bisa mengajar beberapa kelas: dihitung di setiap kelas yang dicentang.
    sebaranKelas: frekuensi(kolom(guru, "guru", "kelas").flatMap(pisahKoma)).sort(urutKelas).map((r) => ({ kelas: r.label, jumlah: r.jumlah })),
    keterampilan: hitungOpsi(kolom(guru, "guru", "keterampilan"), OPSI.keterampilan, "Guru · keterampilan"),
    kebutuhanPendampingan: isian(kolom(guru, "guru", "kebutuhan")),
  },
  kepsek: {
    totalResponden: kepsek.length,
    sebaranJenjang: frekuensi(kolom(kepsek, "kepsek", "jenjang"))
      .sort((a, b) => b.jumlah - a.jumlah || a.label.localeCompare(b.label, "id"))
      .map((r) => ({ jenjang: r.label, jumlah: r.jumlah })),
    dampakProgram: hitungOpsi(kolom(kepsek, "kepsek", "dampak"), OPSI.dampak, "Kepsek · dampak"),
    saran: isian(kolom(kepsek, "kepsek", "saran")),
  },
  ortu: {
    totalResponden: ortu.length,
    manfaat: hitungOpsi(kolom(ortu, "ortu", "manfaat"), OPSI.manfaat, "Ortu · manfaat"),
    testimoni: isian(kolom(ortu, "ortu", "testimoni")),
  },
  siswa: {
    totalResponden: siswa.length,
    pengalamanBelajar: hitungOpsi(kolom(siswa, "siswa", "pengalaman"), OPSI.pengalaman, "Siswa · pengalaman"),
    halDisukai: isian(kolom(siswa, "siswa", "disukai")),
  },
};

const persen = (j, t) => (t ? Math.round((j / t) * 100) : 0);
console.log("");
for (const [nama, bagian, opsi] of [
  ["Guru", data.guru, data.guru.keterampilan],
  ["Kepala Sekolah", data.kepsek, data.kepsek.dampakProgram],
  ["Orang Tua", data.ortu, data.ortu.manfaat],
  ["Peserta Didik", data.siswa, data.siswa.pengalamanBelajar],
]) {
  console.log(`${nama}: ${bagian.totalResponden} responden`);
  for (const o of opsi) console.log(`   ${String(o.jumlah).padStart(3)} (${String(persen(o.jumlah, bagian.totalResponden)).padStart(3)}%)  ${o.singkat}`);
}
console.log(
  `\nJawaban isian: ${data.guru.kebutuhanPendampingan.length} kebutuhan, ${data.kepsek.saran.length} saran, ` +
    `${data.ortu.testimoni.length} testimoni, ${data.siswa.halDisukai.length} hal disukai; ${jumlahSensor} jawaban disensor namanya.`,
);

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
  const tanggal = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  const sumber = dariFolder ? `file JSON di ${dariFolder}, ${tanggal}.` : `Google Sheet (lewat Apps Script), diambil ${tanggal}.`;
  const out = join(ROOT, "src", "data", `${periode}.ts`);
  writeFileSync(out, isiFile(data, sumber), "utf8");
  console.log(`\n✓ Ditulis: src/data/${periode}.ts`);
  const index = readFileSync(join(ROOT, "src", "data", "index.ts"), "utf8");
  if (!index.includes(`"${periode}"`)) {
    console.log(`  ! Periode ${periode} belum terdaftar di src/data/index.ts — tambahkan agar muncul di menu (lihat DOKUMENTASI-DATA.md).`);
  }
  console.log("  Langkah berikut: periksa perubahan (git diff) terutama sensor nama, `npm run build`, lalu commit & push.");
}
