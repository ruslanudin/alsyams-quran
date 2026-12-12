const SHELL_CACHE = 'nurquran-shell-v14';
const DATA_CACHE = 'nurquran-data-v1';
const AUDIO_CACHE = 'nurquran-audio-v1'; // Audio offline unduhan pengguna: jangan pernah dihapus saat pembaruan.
const SHELL_URLS = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/fonts/UthmanicHafs.woff2', '/fonts/LPMQ-IsepMisbah.woff2', '/fonts/SurahNames.woff2'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const oldKeys = keys.filter((key) => ![SHELL_CACHE, DATA_CACHE, AUDIO_CACHE].includes(key));
    await Promise.all(oldKeys.map((key) => caches.delete(key)));
    await self.clients.claim();
    // Jika ini pembaruan dari versi lama, muat ulang tab yang terbuka. Versi lama bisa
    // menyajikan halaman usang yang menunjuk ke file JS yang sudah tidak ada (halaman putih).
    if (oldKeys.some((key) => key.startsWith('nurquran-shell-'))) {
      const windows = await self.clients.matchAll({ type: 'window' });
      windows.forEach((client) => client.navigate(client.url).catch(() => {}));
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const appWindow = windows.find((client) => 'focus' in client);
    if (appWindow) await appWindow.focus();
    else await self.clients.openWindow('/');
  })());
});

function putInShell(request, response) {
  if (response.ok) {
    const copy = response.clone();
    caches.open(SHELL_CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Data API dan audio diatur oleh aplikasi sendiri.
  if (url.pathname.startsWith('/data/')) return; // Data pencarian disimpan sendiri oleh aplikasi.

  // Halaman: ambil dari internet dulu agar versi terbaru selalu tampil; pakai cache hanya saat offline.
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request)
      .then((response) => putInShell('/index.html', response))
      .catch(async () => (await caches.match('/index.html')) || Response.error()));
    return;
  }

  // File di /assets/ punya nama unik per versi (hash), jadi aman diambil dari cache dulu.
  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(caches.match(request).then((cached) => cached
      || fetch(request).then((response) => putInShell(request, response))));
    return;
  }

  // File lain (manifest, ikon): internet dulu, cache sebagai cadangan.
  event.respondWith(fetch(request)
    .then((response) => putInShell(request, response))
    .catch(async () => (await caches.match(request)) || Response.error()));
});
