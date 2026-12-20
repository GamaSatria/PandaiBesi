// Alamat (URL) tiap tampilan dashboard. Setiap kombinasi periode + instrumen
// punya halaman statis sendiri, mis. /2026-s1/kepsek, sehingga:
//   - menu tetap berfungsi sebagai tautan biasa walau JavaScript belum/gagal
//     dimuat (koneksi sangat lambat/putus-putus);
//   - tampilan tertentu bisa dibagikan lewat tautan.
// Tampilan default (periode terbaru, Guru) memakai alamat "/".

import type { Period, SectionKey } from "./types";
import { DEFAULT_PERIOD, PERIOD_BY_KEY, PERIOD_SECTIONS } from "@/data";
import { SECTION_BY_KEY } from "@/components/nav-meta";

export type View = { period: Period; section: SectionKey };

export const DEFAULT_VIEW: View = { period: DEFAULT_PERIOD, section: "guru" };

export function hrefFor({ period, section }: View): string {
  return period === DEFAULT_VIEW.period && section === DEFAULT_VIEW.section ? "/" : `/${period}/${section}`;
}

/** Baca periode & instrumen dari alamat; alamat tak dikenal → tampilan default. */
export function viewFromPath(pathname: string | null): View {
  const [periode, instrumen] = (pathname ?? "/").split("/").filter(Boolean);
  if (!periode || !(periode in PERIOD_BY_KEY)) return DEFAULT_VIEW;
  const period = periode as Period;
  const sections = PERIOD_SECTIONS[period];
  const section = sections.includes(instrumen as SectionKey) ? (instrumen as SectionKey) : sections[0];
  return { period, section };
}

/** Pindah periode: pertahankan instrumen aktif bila tersedia, selain itu ke instrumen pertama. */
export function viewForPeriod(period: Period, current: SectionKey): View {
  const sections = PERIOD_SECTIONS[period];
  return { period, section: sections.includes(current) ? current : sections[0] };
}

export const SITE_TITLE = "Dashboard Evaluasi Layanan PDBK";

/** Mis. "Kepala Sekolah · 2026 Semester 1". */
export const viewLabel = ({ period, section }: View) =>
  `${SECTION_BY_KEY[section].label} · ${PERIOD_BY_KEY[period].label}`;

/** Judul tab browser untuk sebuah tampilan. */
export const documentTitle = (view: View) =>
  hrefFor(view) === "/" ? SITE_TITLE : `${viewLabel(view)} | ${SITE_TITLE}`;
