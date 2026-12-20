import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // CSS disisipkan langsung ke dalam HTML, jadi halaman langsung tampil rapi
    // tanpa menunggu unduhan file CSS terpisah (hemat satu kali bolak-balik
    // jaringan; terasa sekali di koneksi lambat).
    inlineCss: true,
  },
  async headers() {
    return [
      {
        // Service worker harus selalu dicek ulang agar pembaruannya cepat sampai.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
      {
        // Logo disimpan browser selama setahun. Bila logo diganti, pakai nama file baru.
        source: "/logo-96.webp",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
