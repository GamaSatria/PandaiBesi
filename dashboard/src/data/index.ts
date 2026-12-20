// Daftar periode yang tampil di dashboard — SATU-SATUNYA tempat mendaftarkan
// periode. Semua data di-hardcode di folder ini (tanpa database / Google Sheets
// saat halaman dibuka), jadi halaman dibangun sekali saat deploy dan langsung
// tersaji dari CDN.
//
// Menambah periode baru: buat file data (mis. 2026-s2.ts, salin format
// 2026-s1.ts), tambahkan kodenya ke tipe `Period` di src/lib/types.ts, lalu
// daftarkan di PERIODS di bawah (urutan = urutan di menu; paling atas = default).

import type { Period, PeriodMeta, SectionKey } from "@/lib/types";
import { DATA_2026_S1 } from "./2026-s1";
import { DATA_2025_S2 } from "./2025-s2";
import { DATA_2025_S1 } from "./2025-s1";

export const PERIODS: readonly PeriodMeta[] = [
  { key: "2026-s1", label: "2026 Semester 1", versi: 2026, sections: ["guru", "kepsek", "ortu", "siswa"], data: DATA_2026_S1 },
  { key: "2025-s2", label: "2025 Semester 2", versi: 2025, sections: ["guru"], data: DATA_2025_S2 },
  { key: "2025-s1", label: "2025 Semester 1", versi: 2025, sections: ["guru"], data: DATA_2025_S1 },
];

/** Periode yang tampil saat halaman pertama dibuka (paling atas di menu). */
export const DEFAULT_PERIOD: Period = PERIODS[0].key;

export const PERIOD_BY_KEY = Object.fromEntries(PERIODS.map((p) => [p.key, p])) as Record<Period, PeriodMeta>;

/** Map periode → instrumen yang tersedia di menu. */
export const PERIOD_SECTIONS = Object.fromEntries(PERIODS.map((p) => [p.key, p.sections])) as Record<
  Period,
  SectionKey[]
>;
