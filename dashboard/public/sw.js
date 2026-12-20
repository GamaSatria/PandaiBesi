// Service worker Dashboard PDBK: menyimpan halaman & aset di perangkat
// pengunjung agar kunjungan berikutnya langsung terbuka — tetap tampil walau
// sinyal sangat lemah atau sedang offline. Bila jaringan normal, pengunjung
// selalu mendapat versi terbaru dari server.
//
// Strategi:
//  - Halaman (HTML): jaringan dulu. Bila jaringan gagal atau tidak menjawab
//    dalam TIMEOUT_MS, tampilkan salinan tersimpan; salinan tetap diperbarui
//    di belakang layar begitu jaringan menjawab.
//  - Aset build Next.js (/_next/static/…; nama file berisi hash sehingga isinya
//    tidak pernah berubah): ambil dari simpanan, unduh hanya bila belum ada.
//  - Logo & ikon: tampilkan simpanan, perbarui di belakang layar.
//
// Mengubah strategi di file ini? Naikkan VERSION agar simpanan lama dibersihkan.
// Darurat (ingin mematikan service worker): lihat DOKUMENTASI-DATA.md.

const VERSION = "v1";
const CACHE = `pdbk-${VERSION}`;
const TIMEOUT_MS = 3000;
const MAX_ASET = 80;

const HALAMAN_OFFLINE = `<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline | Dashboard Evaluasi Layanan PDBK</title></head>
<body style="font-family:system-ui,sans-serif;max-width:34rem;margin:15vh auto;padding:0 1.25rem;line-height:1.6;color:#1f2937">
<h1 style="font-size:1.35rem;margin:0 0 .5rem">Sedang offline</h1>
<p>Halaman ini belum tersimpan di perangkat Anda. Halaman utama dashboard tersedia offline,
dan dari sana semua periode &amp; instrumen tetap bisa dibuka lewat menu.</p>
<p><a href="/" style="color:#1d4ed8;font-weight:600">Buka halaman utama &rarr;</a></p></body></html>`;

const isAsetBuild = (url) => url.pathname.startsWith("/_next/static/");
const isAsetLain = (url) => /\.(?:webp|png|jpe?g|svg|ico|woff2?)$/.test(url.pathname);

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("pdbk-") && key !== CACHE) await caches.delete(key);
      }
      // Permintaan halaman langsung dikirim browser tanpa menunggu service
      // worker selesai dinyalakan (hemat 0,1–0,5 detik di HP lambat).
      await self.registration.navigationPreload?.enable();
      await self.clients.claim();
    })(),
  );
});

// Kunjungan pertama: halaman dimuat sebelum service worker ada, jadi halaman
// mengirim daftar alamat yang barusan dipakai untuk disimpan. Kebanyakan
// sudah ada di cache browser, jadi hampir tidak menambah unduhan.
// Pesan yang sama dikirim saat pengguna berpindah tampilan lewat menu, agar
// alamat tampilan itu juga tersimpan.
self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "simpan") return;
  event.waitUntil(simpanAwal(data.halaman, Array.isArray(data.aset) ? data.aset : []));
});

async function simpanAwal(halaman, aset) {
  const cache = await caches.open(CACHE);
  const tugas = [];
  if (typeof halaman === "string") {
    const url = new URL(halaman, self.location.origin);
    if (url.origin === self.location.origin) tugas.push(simpanBila(cache, url.pathname, url.pathname));
  }
  for (const a of aset) {
    let url;
    try {
      url = new URL(a, self.location.origin);
    } catch {
      continue;
    }
    if (url.origin === self.location.origin && (isAsetBuild(url) || isAsetLain(url))) {
      tugas.push(simpanBila(cache, url.href, url.href));
    }
  }
  await Promise.all(tugas);
  await pangkas(cache);
}

async function simpanBila(cache, alamat, kunci) {
  if (await cache.match(kunci)) return;
  try {
    // force-cache: pakai salinan di cache browser bila ada (baru saja dimuat),
    // jadi tidak mengunduh ulang.
    const res = await fetch(alamat, { credentials: "same-origin", cache: "force-cache" });
    // Respons hasil redirect tidak boleh dipakai untuk navigasi: jangan simpan.
    if (res.ok && !res.redirected) await cache.put(kunci, res);
  } catch {
    /* offline: lewati */
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") event.respondWith(halaman(event, url));
  else if (isAsetBuild(url)) event.respondWith(asetTetap(request));
  else if (isAsetLain(url)) event.respondWith(asetSegar(event, request));
});

async function halaman(event, url) {
  const cache = await caches.open(CACHE);
  const kunci = url.pathname; // abaikan ?query
  const dariJaringan = Promise.resolve(event.preloadResponse)
    .then((pre) => pre || fetch(event.request))
    .then((res) => {
      if (res.ok) event.waitUntil(cache.put(kunci, res.clone()));
      return res;
    });
  const tersimpan = await cache.match(kunci);
  if (!tersimpan) {
    // Belum pernah disimpan: tunggu jaringan seperti biasa. Bila offline,
    // arahkan ke halaman utama (yang tersimpan) — dari sana semua tampilan
    // tetap bisa dibuka lewat menu karena datanya sudah ada di perangkat.
    return dariJaringan.catch(async (err) => {
      if (!(await cache.match("/"))) throw err;
      return new Response(HALAMAN_OFFLINE, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    });
  }
  event.waitUntil(dariJaringan.catch(() => {}));
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(tersimpan), TIMEOUT_MS);
    dariJaringan.then(
      (res) => {
        clearTimeout(timer);
        // Server bermasalah (5xx) → pakai salinan; selain itu (termasuk 404 &
        // redirect) ikuti jawaban server.
        resolve(res.status >= 500 ? tersimpan : res);
      },
      () => {
        clearTimeout(timer);
        resolve(tersimpan);
      },
    );
  });
}

async function asetTetap(request) {
  const cache = await caches.open(CACHE);
  const tersimpan = await cache.match(request);
  if (tersimpan) return tersimpan;
  const res = await fetch(request);
  if (res.ok) {
    await cache.put(request, res.clone());
    pangkas(cache);
  }
  return res;
}

async function asetSegar(event, request) {
  const cache = await caches.open(CACHE);
  const tersimpan = await cache.match(request);
  const dariJaringan = fetch(request).then((res) => {
    if (res.ok) event.waitUntil(cache.put(request, res.clone()));
    return res;
  });
  if (tersimpan) {
    event.waitUntil(dariJaringan.catch(() => {}));
    return tersimpan;
  }
  return dariJaringan;
}

// Batasi jumlah aset tersimpan: aset build lama (dari deploy sebelumnya) dibuang.
async function pangkas(cache) {
  const keys = (await cache.keys()).filter((r) => isAsetBuild(new URL(r.url)));
  const lebih = keys.length - MAX_ASET;
  for (let i = 0; i < lebih; i++) await cache.delete(keys[i]);
}
