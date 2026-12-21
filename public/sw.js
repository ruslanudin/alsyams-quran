// BUILD_ID diganti otomatis saat `npm run build` (lihat vite.config.js), sehingga setiap rilis
// mendapat cache tampilan baru dan cache versi lama dibersihkan tanpa perlu menaikkan nomor manual.
const BUILD_ID = '__BUILD_ID__';
const SHELL_CACHE = `nurquran-shell-${BUILD_ID}`;
const DATA_CACHE = 'nurquran-data-v1';
const AUDIO_CACHE = 'nurquran-audio-v1'; // Audio offline unduhan pengguna: jangan pernah dihapus saat pembaruan.
const SHELL_URLS = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/fonts/UthmanicHafs.woff2', '/fonts/LPMQ-IsepMisbah.woff2', '/fonts/SurahNames.woff2',
  '/fonts/DMSans-latin.woff2', '/fonts/DMSans-latin-ext.woff2', '/fonts/Manrope-latin.woff2', '/fonts/Manrope-latin-ext.woff2',
  '/fonts/AmiriQuran-arabic.woff2', '/fonts/AmiriQuran-latin.woff2'];
// Diisi saat build dengan semua file /assets (lihat vite.config.js).
const BUILD_ASSETS = [/*__BUILD_ASSETS__*/];
const NAVIGATION_TIMEOUT = 4000; // sinyal lemah: setelah 4 detik pakai salinan offline
// File JS dimuat sebagai modul (membawa header Origin), sedangkan salinan disimpan tanpa header itu.
// Bila server mengirim "Vary: Origin", pencocokan biasa gagal: abaikan Vary.
const MATCH = { ignoreVary: true };
const fromCache = (request) => caches.match(request, MATCH);

// Saat dipasang, simpan juga semua file JS/CSS hasil build (termasuk yang baru dimuat saat tab tertentu
// dibuka), agar aplikasi siap dibuka offline
// sejak kunjungan pertama dan langsung setelah pembaruan.
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await cache.addAll(SHELL_URLS.map((url) => new Request(url, { cache: 'reload' })));
    const page = await cache.match('/index.html', MATCH);
    const html = page ? await page.text() : '';
    const assets = [...new Set([...(html.match(/\/assets\/[^"'\s)]+/g) ?? []), ...BUILD_ASSETS])];
    await cache.addAll(assets);
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const oldKeys = keys.filter((key) => ![SHELL_CACHE, DATA_CACHE, AUDIO_CACHE].includes(key));
    await Promise.all(oldKeys.map((key) => caches.delete(key)));
    await self.clients.claim();
    // Pembaruan dari versi lama: beri tahu tab yang terbuka. Tab tidak dimuat ulang paksa agar dzikir,
    // audio, atau hafalan yang sedang berjalan tidak terputus; versi baru dipakai saat pindah halaman
    // atau saat pengguna menekan "Perbarui".
    if (oldKeys.some((key) => key.startsWith('nurquran-shell-'))) {
      const windows = await self.clients.matchAll({ type: 'window' });
      windows.forEach((client) => client.postMessage({ type: 'app-updated' }));
    }
  })());
});

// Notifikasi boleh membawa alamat tujuan (mis. pengingat mutabaah membuka tab Mutabaah). Tanpa alamat
// (pengingat shalat), jendela aplikasi yang ada cukup didepankan.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = typeof event.notification.data?.url === 'string' && event.notification.data.url.startsWith('/')
    ? event.notification.data.url : null;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const appWindow = windows.find((client) => 'focus' in client);
    if (!appWindow) {
      await self.clients.openWindow(target ?? '/');
      return;
    }
    await appWindow.focus();
    if (target && 'navigate' in appWindow) await appWindow.navigate(target).catch(() => {});
  })());
});

function putInShell(request, response) {
  if (response.ok) {
    const copy = response.clone();
    caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

const delay = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// Halaman: internet dulu agar versi terbaru tampil. Bila internet tidak menjawab dalam 4 detik dan ada
// salinan offline, salinan itu dipakai; jawaban internet yang datang belakangan tetap memperbarui cache.
async function handleNavigation(event) {
  const network = fetch(event.request).then((response) => putInShell('/index.html', response));
  event.waitUntil(network.then(() => {}, () => {}));
  const cachedPage = () => fromCache('/index.html');
  try {
    return await Promise.race([
      network,
      delay(NAVIGATION_TIMEOUT).then(async () => (await cachedPage()) || network),
    ]);
  } catch {
    return (await cachedPage()) || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Data API dan audio diatur oleh aplikasi sendiri.
  if (url.pathname.startsWith('/data/')) return; // Data pencarian disimpan sendiri oleh aplikasi.

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(event));
    return;
  }

  // File di /assets/ punya nama unik per versi (hash), jadi aman diambil dari cache dulu.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(fromCache(request).then((cached) => cached
      || fetch(request).then((response) => putInShell(request, response))));
    return;
  }

  // File lain (manifest, ikon, huruf): internet dulu, cache sebagai cadangan.
  event.respondWith(fetch(request)
    .then((response) => putInShell(request, response))
    .catch(async () => (await fromCache(request)) || Response.error()));
});
