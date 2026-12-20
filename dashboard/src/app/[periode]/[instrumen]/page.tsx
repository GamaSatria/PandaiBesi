import type { Metadata } from "next";
import { DashboardShell } from "@/components/DashboardShell";
import { PERIODS } from "@/data";
import { viewFromPath, viewLabel } from "@/lib/routes";

// Satu halaman statis untuk tiap kombinasi periode + instrumen, mis.
// /2026-s1/kepsek. Semua dibuat saat build; alamat lain → 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return PERIODS.flatMap((p) => p.sections.map((instrumen) => ({ periode: p.key, instrumen })));
}

type Props = { params: Promise<{ periode: string; instrumen: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { periode, instrumen } = await params;
  return { title: viewLabel(viewFromPath(`/${periode}/${instrumen}`)) };
}

export default function Page() {
  return <DashboardShell />;
}
