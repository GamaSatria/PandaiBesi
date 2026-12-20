// Tipe data dashboard. Isi datanya sendiri ada di src/data/ (satu file per periode).

export type Period = "2026-s2" | "2026-s1" | "2025-s2" | "2025-s1";

export type SectionKey = "guru" | "kepsek" | "ortu" | "siswa" | "teman";

/**
 * Versi kuesioner yang dipakai sebuah periode. Instrumen Guru 2025 berbeda
 * pertanyaannya dengan 2026, jadi tampilannya juga berbeda (lihat GuruSection).
 */
export type VersiInstrumen = 2025 | 2026;

export type PeriodMeta = {
  key: Period;
  /** Teks di menu, mis. "2026 Semester 1". */
  label: string;
  versi: VersiInstrumen;
  /** Instrumen yang tersedia (tampil aktif di menu) pada periode ini. */
  sections: SectionKey[];
  data: DashboardData;
};

export type DashboardData = {
  guru: GuruData;
  kepsek: KepsekData;
  ortu: OrtuData;
  siswa: SiswaData;
  teman: TemanData;
};

/** Item chart berskala persen 0-100. `aspek` = label pendek, `aspekFull` = teks lengkap (tooltip/detail). */
export type AspekItem = { aspek: string; aspekFull?: string; nilai: number };

export type GuruData = {
  totalResponden: number;
  sebaranKelas: { kelas: string; jumlah: number }[];
  capaianKeterampilan: { skill: string; skillFull?: string; jumlah: number }[];
  kebutuhanPendampingan: string[];
  /** Khusus instrumen 2025: pemahaman guru tentang regulasi pendidikan inklusif. */
  pemahamanInklusif?: AspekItem[];
  /** Khusus instrumen 2025: skill yang didapat guru setelah pendampingan. */
  skillYangDidapat?: AspekItem[];
  /** Khusus instrumen 2025: kemampuan yang dapat dilakukan PDBK (batang horizontal, persen 0-100). */
  chartTower?: { name: string; nameFull?: string; value: number }[];
};

export type KepsekData = {
  totalResponden: number;
  sebaranJenjang: { name: string; value: number }[];
  /** `sesudah` = persen kepala sekolah yang memilih aspek, `sesudahCount` = jumlahnya. */
  dampakProgram: { aspek: string; aspekFull?: string; sesudah: number; sesudahCount: number }[];
  saran: string[];
};

export type OrtuData = {
  totalResponden: number;
  capaianManfaat: AspekItem[];
  perubahanPositif: { judul: string; cerita: string }[];
};

export type SiswaData = {
  totalResponden: number;
  /** Mulai 2026 Semester 2 (pertanyaan "Kelas" baru ada di Form). Kosong/tidak ada = grafik kelas tidak ditampilkan. */
  sebaranKelas?: { kelas: string; jumlah: number }[];
  pengalamanBelajar: AspekItem[];
  halDisukai: string[];
};

/** Instrumen Teman PDBK (teman sekelas peserta didik berkebutuhan khusus), mulai 2026 Semester 2. */
export type TemanData = {
  totalResponden: number;
  sebaranKelas: { kelas: string; jumlah: number }[];
  /** Perkembangan yang terlihat pada teman PDBK; `nilai` = persen responden, `jumlah` = banyaknya. */
  perkembangan: (AspekItem & { jumlah: number })[];
  halDisukai: string[];
};

// Seksi tanpa data: dipakai periode yang tidak punya instrumen tsb (mis. 2025
// hanya punya instrumen Guru).
export const EMPTY_GURU: GuruData = {
  totalResponden: 0,
  sebaranKelas: [],
  capaianKeterampilan: [],
  kebutuhanPendampingan: [],
};
export const EMPTY_KEPSEK: KepsekData = { totalResponden: 0, sebaranJenjang: [], dampakProgram: [], saran: [] };
export const EMPTY_ORTU: OrtuData = { totalResponden: 0, capaianManfaat: [], perubahanPositif: [] };
export const EMPTY_SISWA: SiswaData = { totalResponden: 0, pengalamanBelajar: [], halDisukai: [] };
export const EMPTY_TEMAN: TemanData = { totalResponden: 0, sebaranKelas: [], perkembangan: [], halDisukai: [] };
