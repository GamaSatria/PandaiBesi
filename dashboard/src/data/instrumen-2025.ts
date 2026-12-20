// Format data instrumen versi 2025 (hanya instrumen Guru; Kepsek/Ortu/Siswa
// kosong) + pengubahnya menjadi data tampilan dashboard. Dipakai oleh
// 2025-s1.ts dan 2025-s2.ts.
//
// File periode cukup berisi JUMLAH responden yang memilih tiap opsi (angka dari
// ringkasan Google Form). Persentase dihitung otomatis terhadap totalResponden.
// Opsi yang tidak diisi tidak ditampilkan di chart.
import type { AspekItem, DashboardData, GuruData } from "@/lib/types";
import { EMPTY_KEPSEK, EMPTY_ORTU, EMPTY_SISWA, EMPTY_TEMAN } from "@/lib/types";

type Opsi = { aspek: string; aspekFull: string };

// Label pendek (`aspek`) dipendekkan ~3 kata agar tidak tumpang tindih di
// chart; teks lengkap (`aspekFull`) tampil sebagai tooltip/detail.

const REGULASI = {
  uu20: { aspek: "UU 20/2003", aspekFull: "UU Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional" },
  uu8: { aspek: "UU 8/2016", aspekFull: "UU Nomor 8 Tahun 2016 tentang Penyandang Disabilitas" },
  permen48: {
    aspek: "Permen 48/2023",
    aspekFull:
      "Permendikbudristek Nomor 48 Tahun 2023 tentang Akomodasi yang Layak Peserta Didik Penyandang Disabilitas pada Satuan Pendidikan Anak Usia Dini, Pendidikan Dasar, dan Pendidikan Menengah",
  },
  perda4: {
    aspek: "Perda 4/2022",
    aspekFull:
      "Perda Provinsi DKI Jakarta Nomor 4 Tahun 2022 tentang Pelaksanaan Penghormatan, Pelindungan, dan Pemenuhan Hak Penyandang Disabilitas",
  },
  pergub40: {
    aspek: "Pergub 40/2021",
    aspekFull: "Pergub Provinsi DKI Jakarta Nomor 40 Tahun 2021 tentang Penyelenggaraan Pendidikan Inklusif",
  },
} satisfies Record<string, Opsi>;

const SKILL_GURU = {
  mengenali: { aspek: "Mengenali Jenis PDBK...", aspekFull: "Mengenali jenis PDBK" },
  penanganan: { aspek: "Cara Penanganan PDBK...", aspekFull: "Mengetahui cara penanganan PDBK" },
  strategi: { aspek: "Strategi Pembelajaran...", aspekFull: "Mengetahui cara menyusun strategi pembelajaran bagi PDBK" },
  pembelajaran: { aspek: "Pembelajaran Sesuai...", aspekFull: "Mampu memberikan pembelajaran sesuai kondisi PDBK" },
  penilaian: { aspek: "Penilaian Hasil Belajar...", aspekFull: "Mampu memberikan penilaian hasil belajar PDBK" },
} satisfies Record<string, Opsi>;

const KEMAMPUAN_PDBK = {
  wajahSenang: { aspek: "Wajah Senang...", aspekFull: "Menunjukkan wajah senang/semangat berada di sekolah" },
  percayaDiri: { aspek: "Percaya Diri...", aspekFull: "Tampak percaya diri dalam lingkungan di kelasnya" },
  dudukTenang: { aspek: "Duduk Tenang...", aspekFull: "Duduk tenang selama proses pembelajaran di kelas" },
  temanKelas: { aspek: "Teman Kelas...", aspekFull: "Berbicara dengan teman di kelas" },
  denganGuru: { aspek: "Dengan Guru...", aspekFull: "Berbicara dengan guru" },
  keToilet: { aspek: "Ke Toilet...", aspekFull: "Ke kamar mandi (BAK/BAB) tanpa bantuan orang lain" },
  bermainTeman: { aspek: "Bermain Teman...", aspekFull: "Bermain dengan teman sebayanya yang lain" },
  fokusDengar: { aspek: "Fokus Dengar...", aspekFull: "Lebih fokus mendengarkan materi yang diberikan guru" },
  selesaikanTugas: { aspek: "Selesaikan Tugas...", aspekFull: "Menyelesaikan tugas yang diberikan guru" },
  ikutiAturan: { aspek: "Ikuti Aturan...", aspekFull: "Bisa mengikuti aturan yang diterapkan sekolah" },
} satisfies Record<string, Opsi>;

type Jumlah<T> = Partial<Record<keyof T, number>>;

export type Semester2025 = {
  totalResponden: number;
  sebaranKelas: GuruData["sebaranKelas"];
  regulasi: Jumlah<typeof REGULASI>;
  skill: Jumlah<typeof SKILL_GURU>;
  kemampuan: Jumlah<typeof KEMAMPUAN_PDBK>;
};

/** Jumlah pemilih per opsi → item chart (persen), urut sesuai daftar opsi. */
function toAspek<T extends Record<string, Opsi>>(opsi: T, jumlah: Jumlah<T>, total: number): AspekItem[] {
  return (Object.keys(opsi) as (keyof T)[]).flatMap((key) => {
    const n = jumlah[key];
    return n === undefined ? [] : [{ ...opsi[key], nilai: Math.round((n / total) * 100) }];
  });
}

export function buatData2025({ totalResponden, sebaranKelas, regulasi, skill, kemampuan }: Semester2025): DashboardData {
  return {
    guru: {
      totalResponden,
      sebaranKelas,
      capaianKeterampilan: [],
      kebutuhanPendampingan: [],
      pemahamanInklusif: toAspek(REGULASI, regulasi, totalResponden),
      skillYangDidapat: toAspek(SKILL_GURU, skill, totalResponden),
      chartTower: toAspek(KEMAMPUAN_PDBK, kemampuan, totalResponden).map((d) => ({
        name: d.aspek,
        nameFull: d.aspekFull,
        value: d.nilai,
      })),
    },
    kepsek: EMPTY_KEPSEK,
    ortu: EMPTY_ORTU,
    siswa: EMPTY_SISWA,
    teman: EMPTY_TEMAN,
  };
}
