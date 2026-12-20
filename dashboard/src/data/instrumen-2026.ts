// Format data instrumen versi 2026 (Guru, Kepala Sekolah, Orang Tua, Peserta
// Didik, dan mulai Semester 2 juga Teman PDBK) + pengubahnya menjadi data
// tampilan dashboard.
//
// File periode (mis. 2026-s1.ts) cukup berisi angka JUMLAH responden yang
// memilih tiap opsi dan teks jawaban isian. Persentase, urutan, dan label
// pendek dihitung otomatis di sini, jadi tidak perlu dihitung manual.

import { EMPTY_TEMAN, type AspekItem, type DashboardData, type TemanData } from "@/lib/types";

/** Satu opsi pertanyaan pilihan (checkbox) beserta jumlah responden yang memilihnya. */
export type OpsiDipilih = {
  /** Teks opsi persis seperti di Google Form. Tampil di grafik. */
  opsi: string;
  /** Label pendek untuk kartu ringkasan. Opsional: bila kosong dibuat otomatis (3 kata pertama + "..."). */
  singkat?: string;
  /** Jumlah responden yang mencentang opsi ini. */
  jumlah: number;
};

export type DataPeriode2026 = {
  guru: {
    totalResponden: number;
    /** Urutan tampil = urutan di sini. */
    sebaranKelas: { kelas: string; jumlah: number }[];
    /** Otomatis diurutkan dari jumlah terbanyak. */
    keterampilan: OpsiDipilih[];
    /** Jawaban isian "Pendampingan apa yang masih dibutuhkan?". */
    kebutuhanPendampingan: string[];
  };
  kepsek: {
    totalResponden: number;
    sebaranJenjang: { jenjang: string; jumlah: number }[];
    /** Urutan tampil = urutan di sini (5 opsi tetap). */
    dampakProgram: OpsiDipilih[];
    saran: string[];
  };
  ortu: {
    totalResponden: number;
    /** Otomatis diurutkan dari jumlah terbanyak. */
    manfaat: OpsiDipilih[];
    /** Jawaban isian "Perubahan positif yang terlihat pada anak". */
    testimoni: string[];
  };
  siswa: {
    totalResponden: number;
    /** Opsional (pertanyaan "Kelas" ada mulai 2026 Semester 2). Urutan tampil = urutan di sini. */
    sebaranKelas?: { kelas: string; jumlah: number }[];
    /** Otomatis diurutkan dari jumlah terbanyak. */
    pengalamanBelajar: OpsiDipilih[];
    /** Jawaban isian "Hal yang paling saya sukai di sekolah" (dipakai word cloud). */
    halDisukai: string[];
  };
  /** Instrumen Teman PDBK (mulai 2026 Semester 2). Kosongkan bila periode tidak memakainya. */
  teman?: {
    totalResponden: number;
    /** Urutan tampil = urutan di sini. */
    sebaranKelas: { kelas: string; jumlah: number }[];
    /** "Perkembangan yang terlihat dari teman kelas…"; otomatis diurutkan dari jumlah terbanyak. */
    perkembangan: OpsiDipilih[];
    /** Jawaban isian "Hal yang paling saya sukai di sekolah" (dipakai word cloud). */
    halDisukai: string[];
  };
};

/** Persen dibulatkan ke bilangan bulat terdekat (0 bila belum ada responden). */
export const persen = (jumlah: number, total: number) => (total > 0 ? Math.round((jumlah / total) * 100) : 0);

/** Label pendek: maks. 3 kata + "..." agar muat di kartu. */
export function labelPendek(teks: string): string {
  const kata = teks.trim().split(/\s+/);
  return kata.length <= 3 ? teks.trim() : `${kata.slice(0, 3).join(" ")}...`;
}

/** Urutkan dari jumlah terbanyak; yang seri tetap sesuai urutan di file. */
const terbanyakDulu = (rows: OpsiDipilih[]) => [...rows].sort((a, b) => b.jumlah - a.jumlah);

function keAspek(rows: OpsiDipilih[], total: number): AspekItem[] {
  return terbanyakDulu(rows).map((o) => ({
    aspek: o.singkat || labelPendek(o.opsi),
    aspekFull: o.opsi,
    nilai: persen(o.jumlah, total),
  }));
}

export function buatData2026(d: DataPeriode2026): DashboardData {
  return {
    guru: {
      totalResponden: d.guru.totalResponden,
      sebaranKelas: d.guru.sebaranKelas,
      capaianKeterampilan: terbanyakDulu(d.guru.keterampilan).map((o) => ({
        skill: o.singkat || labelPendek(o.opsi),
        skillFull: o.opsi,
        jumlah: o.jumlah,
      })),
      kebutuhanPendampingan: d.guru.kebutuhanPendampingan,
    },
    kepsek: {
      totalResponden: d.kepsek.totalResponden,
      sebaranJenjang: d.kepsek.sebaranJenjang.map((j) => ({ name: j.jenjang, value: j.jumlah })),
      dampakProgram: d.kepsek.dampakProgram.map((o) => ({
        aspek: o.singkat || labelPendek(o.opsi),
        aspekFull: o.opsi,
        sesudah: persen(o.jumlah, d.kepsek.totalResponden),
        sesudahCount: o.jumlah,
      })),
      saran: d.kepsek.saran,
    },
    ortu: {
      totalResponden: d.ortu.totalResponden,
      capaianManfaat: keAspek(d.ortu.manfaat, d.ortu.totalResponden),
      perubahanPositif: d.ortu.testimoni.map((cerita, i) => ({ judul: `Testimoni ${i + 1}`, cerita })),
    },
    siswa: {
      totalResponden: d.siswa.totalResponden,
      sebaranKelas: d.siswa.sebaranKelas,
      pengalamanBelajar: keAspek(d.siswa.pengalamanBelajar, d.siswa.totalResponden),
      halDisukai: d.siswa.halDisukai,
    },
    teman: d.teman ? buatTeman(d.teman) : EMPTY_TEMAN,
  };
}

function buatTeman(t: NonNullable<DataPeriode2026["teman"]>): TemanData {
  return {
    totalResponden: t.totalResponden,
    sebaranKelas: t.sebaranKelas,
    perkembangan: terbanyakDulu(t.perkembangan).map((o) => ({
      aspek: o.singkat || labelPendek(o.opsi),
      aspekFull: o.opsi,
      nilai: persen(o.jumlah, t.totalResponden),
      jumlah: o.jumlah,
    })),
    halDisukai: t.halDisukai,
  };
}
