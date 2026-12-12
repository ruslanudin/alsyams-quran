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

export function offlineSupported(qari) {
  return Boolean(FOLDERS[qari]) && 'caches' in window;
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

// Mengunduh daftar ayat (4 file sekaligus). onProgress(selesai, jumlah, bytes). Bisa dibatalkan lewat signal.
export async function downloadAudio(qari, refs, { onProgress = () => {}, signal } = {}) {
  if (!offlineSupported(qari)) throw new Error('Qari ini belum mendukung unduhan offline.');
  navigator.storage?.persist?.().catch(() => {});
  const cache = await caches.open(CACHE);
  const bits = bitsOf(readManifest()[qari]);
  const pending = refs.filter(([surah, ayah]) => !hasBit(bits, globalIndex(surah, ayah)));
  let done = refs.length - pending.length;
  let bytes = 0;
  onProgress(done, refs.length, bytes);
  let cursor = 0;
  const worker = async () => {
    while (cursor < pending.length) {
      if (signal?.aborted) throw new DOMException('Dibatalkan', 'AbortError');
      const ref = pending[cursor++];
      const url = audioUrl(qari, ...ref);
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error(`Audio ${ref.join(':')} gagal diunduh (${response.status})`);
      const blob = await response.blob();
      await cache.put(url, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } }));
      updateEntry(qari, [ref], true, blob.size);
      done += 1;
      bytes += blob.size;
      onProgress(done, refs.length, bytes);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

export async function deleteAudio(qari, refs) {
  if (!('caches' in window)) return;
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
  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls.clear();
  if ('caches' in window) await caches.delete(CACHE);
  localStorage.removeItem(KEY);
}
