// Audio offline: file audio per ayat diunduh dari EveryAyah (mengizinkan unduhan lintas situs/CORS)
// ke Cache Storage, lalu diputar dari perangkat. Daftar ayat yang sudah diunduh dicatat per qari.
import { globalIndex } from './progress.js';

const CACHE = 'nurquran-audio-v1';
const KEY = 'nurquran-audio-offline';
const TOTAL = 6236;

// Qari aplikasi → folder rekaman yang sama di EveryAyah.
const FOLDERS = {
  '01': 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
  '02': 'Muhsin_Al_Qasim_192kbps',
  '03': 'Abdurrahmaan_As-Sudais_64kbps',
  '05': 'Alafasy_128kbps',
  '06': 'Yasser_Ad-Dussary_128kbps',
  'minshawi-anak': 'Minshawy_Teacher_128kbps',
};

const RETRIES = 2; // percobaan ulang per file, dengan jeda 1 dan 2 detik
const FILE_TIMEOUT = 30_000;
const MIN_AUDIO_BYTES = 1024; // file audio ayat terpendek pun jauh di atas 1 KB

const hasCacheStorage = () => typeof globalThis.caches !== 'undefined';

export function offlineSupported(qari) {
  return Boolean(FOLDERS[qari]) && hasCacheStorage();
}

const abortError = () => new DOMException('Dibatalkan', 'AbortError');

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(abortError()); }, { once: true });
  });
}

// WiFi publik yang meminta login bisa menjawab dengan halaman HTML: jangan simpan sebagai audio.
function isAudio(response, blob) {
  const type = (response.headers.get('Content-Type') || '').toLowerCase();
  if (type && !type.startsWith('audio/') && !type.includes('octet-stream') && !type.includes('mpeg')) return false;
  return blob.size >= MIN_AUDIO_BYTES;
}

function failure(message, retry) {
  return Object.assign(new Error(message), { retry });
}

async function fetchAudioOnce(url, signal) {
  const controller = new AbortController();
  const stop = () => controller.abort();
  signal.addEventListener('abort', stop, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, FILE_TIMEOUT);
  try {
    const response = await fetch(url, { signal: controller.signal });
    // 5xx dan 429 biasanya sementara; 404 dan sejenisnya tidak akan berubah bila dicoba lagi.
    if (!response.ok) throw failure(`gagal diunduh (${response.status})`, response.status >= 500 || response.status === 429);
    const blob = await response.blob();
    if (!isAudio(response, blob)) throw failure('bukan file audio. Bila memakai WiFi publik, masuk (login) dulu', false);
    return blob;
  } catch (error) {
    if (signal.aborted) throw abortError();
    if (timedOut) throw failure('melewati batas waktu', true);
    if (error.retry === undefined) error.retry = true; // gangguan jaringan
    throw error;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

async function fetchAudio(url, signal) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await fetchAudioOnce(url, signal);
    } catch (error) {
      if (error.name === 'AbortError' || !error.retry || attempt >= RETRIES) throw error;
      await wait(1000 * 2 ** attempt, signal);
    }
  }
}

function audioUrl(qari, surah, ayah) {
  return `https://everyayah.com/data/${FOLDERS[qari]}/${String(surah).padStart(3, '0')}${String(ayah).padStart(3, '0')}.mp3`;
}

function readManifest() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

function writeManifest(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function bitsOf(entry) {
  const bits = new Uint8Array(Math.ceil(TOTAL / 8));
  try {
    const text = atob(entry?.bits || '');
    for (let i = 0; i < Math.min(text.length, bits.length); i += 1) bits[i] = text.charCodeAt(i);
  } catch { /* kosong */ }
  return bits;
}

function encode(bits) {
  let text = '';
  bits.forEach((byte) => { text += String.fromCharCode(byte); });
  return btoa(text);
}

const hasBit = (bits, index) => (bits[index >> 3] >> (index & 7)) & 1;

function updateEntry(qari, refs, add, bytesDelta) {
  const data = readManifest();
  const bits = bitsOf(data[qari]);
  for (const [surah, ayah] of refs) {
    const index = globalIndex(surah, ayah);
    if (add) bits[index >> 3] |= 1 << (index & 7);
    else bits[index >> 3] &= ~(1 << (index & 7));
  }
  const bytes = Math.max(0, (data[qari]?.bytes ?? 0) + bytesDelta);
  data[qari] = { bits: encode(bits), bytes };
  writeManifest(data);
}

export function isDownloaded(qari, surah, ayah) {
  return offlineSupported(qari) && Boolean(hasBit(bitsOf(readManifest()[qari]), globalIndex(surah, ayah)));
}

// Berapa ayat dari daftar yang sudah tersimpan untuk qari ini.
export function downloadedCount(qari, refs) {
  if (!offlineSupported(qari)) return 0;
  const bits = bitsOf(readManifest()[qari]);
  return refs.filter(([surah, ayah]) => hasBit(bits, globalIndex(surah, ayah))).length;
}

export function totalDownloadedBytes() {
  return Object.values(readManifest()).reduce((sum, entry) => sum + (entry?.bytes ?? 0), 0);
}

// Alamat audio yang siap diputar dari perangkat (blob), dibuat lebih dulu agar pemutaran tetap
// langsung terjadi di dalam ketukan pengguna (syarat Safari/iPhone).
const objectUrls = new Map();

export function localAudioUrl(qari, surah, ayah) {
  return objectUrls.get(`${qari}:${surah}:${ayah}`) ?? null;
}

export async function prepareLocalAudio(qari, refs) {
  if (!offlineSupported(qari)) return;
  const bits = bitsOf(readManifest()[qari]);
  const wanted = refs.filter(([surah, ayah]) => hasBit(bits, globalIndex(surah, ayah)) && !objectUrls.has(`${qari}:${surah}:${ayah}`));
  if (!wanted.length) return;
  const cache = await caches.open(CACHE);
  for (const [surah, ayah] of wanted) {
    const response = await cache.match(audioUrl(qari, surah, ayah)).catch(() => null);
    if (!response) continue;
    objectUrls.set(`${qari}:${surah}:${ayah}`, URL.createObjectURL(await response.blob()));
  }
}

// Mencocokkan catatan unduhan dengan file yang benar-benar ada di Cache Storage. Bila file terhapus
// (mis. dibersihkan browser) sementara catatannya masih ada, ayat itu ditandai belum diunduh agar bisa
// diunduh ulang. Mengembalikan true bila catatan berubah.
export async function syncDownloadedWithCache(qari) {
  if (!offlineSupported(qari)) return false;
  const data = readManifest();
  const entry = data[qari];
  if (!entry) return false;
  const cache = await caches.open(CACHE);
  const present = new Set();
  const pattern = /\/data\/([^/]+)\/(\d{3})(\d{3})\.mp3$/;
  for (const request of await cache.keys()) {
    const match = pattern.exec(request.url);
    if (match && match[1] === FOLDERS[qari]) present.add(globalIndex(Number(match[2]), Number(match[3])));
  }
  const bits = bitsOf(entry);
  let before = 0;
  let missing = 0;
  for (let index = 0; index < TOTAL; index += 1) {
    if (!hasBit(bits, index)) continue;
    before += 1;
    if (!present.has(index)) {
      bits[index >> 3] &= ~(1 << (index & 7));
      missing += 1;
    }
  }
  if (!missing) return false;
  const remaining = before - missing;
  if (remaining) data[qari] = { bits: encode(bits), bytes: Math.round((entry.bytes ?? 0) * (remaining / before)) };
  else delete data[qari];
  writeManifest(data);
  return true;
}

// Hanya satu unduhan berjalan: memulai unduhan baru menghentikan unduhan sebelumnya.
let activeDownload = null;

// Mengunduh daftar ayat (4 file sekaligus). onProgress(selesai, jumlah, bytes). Bisa dibatalkan lewat signal.
// Satu file gagal (setelah dicoba ulang) menghentikan semua jalur; ayat yang sudah tersimpan tetap tersimpan,
// jadi unduhan bisa dilanjutkan kapan saja.
export async function downloadAudio(qari, refs, { onProgress = () => {}, signal } = {}) {
  if (!offlineSupported(qari)) throw new Error('Qari ini belum mendukung unduhan offline.');
  activeDownload?.abort();
  const controller = new AbortController();
  activeDownload = controller;
  const stop = () => controller.abort();
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    globalThis.navigator?.storage?.persist?.().catch(() => {});
    await syncDownloadedWithCache(qari).catch(() => false);
    const cache = await caches.open(CACHE);
    const bits = bitsOf(readManifest()[qari]);
    const pending = refs.filter(([surah, ayah]) => !hasBit(bits, globalIndex(surah, ayah)));
    let done = refs.length - pending.length;
    let bytes = 0;
    onProgress(done, refs.length, bytes);
    let cursor = 0;
    const worker = async () => {
      while (cursor < pending.length) {
        if (controller.signal.aborted) throw abortError();
        const ref = pending[cursor++];
        const url = audioUrl(qari, ...ref);
        let blob;
        try {
          blob = await fetchAudio(url, controller.signal);
        } catch (error) {
          if (error.name === 'AbortError') throw error;
          throw new Error(`Audio ${ref.join(':')} ${error.message}`);
        }
        if (controller.signal.aborted) throw abortError();
        await cache.put(url, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } }));
        updateEntry(qari, [ref], true, blob.size);
        done += 1;
        bytes += blob.size;
        onProgress(done, refs.length, bytes);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
  } catch (error) {
    controller.abort();
    throw error;
  } finally {
    signal?.removeEventListener('abort', stop);
    if (activeDownload === controller) activeDownload = null;
  }
}

export async function deleteAudio(qari, refs) {
  if (!hasCacheStorage()) return;
  const cache = await caches.open(CACHE);
  let freed = 0;
  for (const [surah, ayah] of refs) {
    const url = audioUrl(qari, surah, ayah);
    const response = await cache.match(url).catch(() => null);
    if (response) freed += (await response.blob()).size;
    await cache.delete(url);
    const key = `${qari}:${surah}:${ayah}`;
    if (objectUrls.has(key)) { URL.revokeObjectURL(objectUrls.get(key)); objectUrls.delete(key); }
  }
  updateEntry(qari, refs, false, -freed);
}

export async function deleteAllAudio() {
  activeDownload?.abort();
  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls.clear();
  if (hasCacheStorage()) await caches.delete(CACHE);
  localStorage.removeItem(KEY);
}
