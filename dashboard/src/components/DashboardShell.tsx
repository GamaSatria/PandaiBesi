"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { VersiInstrumen } from "@/lib/types";
import { PERIOD_BY_KEY } from "@/data";
import { documentTitle, hrefFor, viewFromPath, type View } from "@/lib/routes";
import { SECTION_BY_KEY, type SectionMeta } from "./nav-meta";
import { Sidebar, MobileNav } from "./Sidebar";
import { GuruSection, KepsekSection, OrtuSection, SiswaSection, TemanSection } from "./sections";

// Judul halaman: label instrumen + pengantar yang menjelaskan siapa yang
// mengisi dan apa saja yang ditampilkan di halaman ini.
function PageHeader({ meta, versi }: Readonly<{ meta: SectionMeta; versi: VersiInstrumen }>) {
  const description = versi === 2025 && meta.archiveDescription ? meta.archiveDescription : meta.description;
  return (
    <header>
      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-tone-ink">Instrumen untuk</p>
      <h1
        id="section-title"
        className="mt-1.5 text-[30px] font-extrabold leading-[1.1] tracking-[-0.025em] text-balance text-ink sm:text-[38px]"
      >
        {meta.label}
      </h1>
      <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-pretty text-body sm:text-base">{description}</p>
      <div aria-hidden className="divider-fade mt-6 md:mt-8" />
    </header>
  );
}

export function DashboardShell() {
  // Tampilan aktif (periode + instrumen) dibaca dari alamat halaman, mis.
  // /2026-s1/kepsek. Halaman tiap alamat sudah dibuat statis saat build.
  const view = viewFromPath(usePathname());
  // Animasi masuk hanya setelah pengguna berpindah tampilan, bukan saat load
  // pertama — konten awal langsung terlihat (LCP tidak tertunda animasi).
  const [hasSwitched, setHasSwitched] = useState(false);
  const mainRef = useRef<HTMLElement | null>(null);

  const title = documentTitle(view);
  useEffect(() => {
    document.title = title;
  }, [title]);

  // Semua data periode sudah ada di browser, jadi berpindah tampilan cukup
  // dengan mengganti alamat (tanpa memuat ulang halaman / menunggu jaringan).
  // Riwayat browser & tombol Back tetap berfungsi.
  const navigate = (next: View) => {
    const href = hrefFor(next);
    if (href !== window.location.pathname) window.history.pushState(null, "", href);
    setHasSwitched(true);
    mainRef.current?.scrollTo({ top: 0 });
    // Minta service worker (public/sw.js) ikut menyimpan halaman tampilan ini,
    // agar alamatnya tetap bisa dibuka ulang saat offline.
    navigator.serviceWorker?.controller?.postMessage({ type: "simpan", halaman: href });
  };

  const { data, versi } = PERIOD_BY_KEY[view.period];
  const meta = SECTION_BY_KEY[view.section];

  const section = {
    guru: <GuruSection data={data.guru} versi={versi} />,
    kepsek: <KepsekSection data={data.kepsek} />,
    ortu: <OrtuSection data={data.ortu} />,
    siswa: <SiswaSection data={data.siswa} />,
    teman: <TemanSection data={data.teman} />,
  }[view.section];

  return (
    <div className="flex h-dvh">
      {/* Desktop sidebar — hidden below md */}
      <Sidebar view={view} navigate={navigate} />

      {/* Right column: mobile top bar + main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav view={view} navigate={navigate} />

        <main ref={mainRef} id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto focus:outline-none">
          <div
            key={`${view.period}-${view.section}`}
            className={`tone-${meta.tone} mx-auto w-full max-w-6xl px-4 pb-14 pt-6 sm:px-6 md:px-8 md:pt-10 lg:px-10 ${
              hasSwitched ? "anim-enter" : ""
            }`}
          >
            <PageHeader meta={meta} versi={versi} />
            <div className="mt-6 md:mt-8">{section}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
