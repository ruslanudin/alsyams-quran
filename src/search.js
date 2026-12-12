// Pencarian ayat: kata dalam terjemahan Indonesia, kata Arab (tanpa harakat), atau rujukan surah:ayat.
// Data seluruh Al-Qur'an (public/data/search-id.json: terjemahan Kemenag; search-ar.json: teks Arab tanpa
// harakat; keduanya dari alquran.cloud) diunduh sekali, ±300 KB / ±190 KB terkompres, lalu tersimpan untuk offline.
import { validateSearchIndex } from './validate.js';

const indexes = {};

const ARABIC_RE = /[؀-ۿ]/;
const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

export function normalizeArabic(text) {
  return text.replace(TASHKEEL, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
}

function normalizeLatin(text) {
  return text.toLocaleLowerCase('id').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9\s-]/g, ' ');
}

export function isArabicQuery(query) {
  return ARABIC_RE.test(query);
}

// Teks tidak pernah berubah: bila sudah tersimpan di cache data aplikasi, langsung dipakai tanpa unduh ulang.
// Isinya diperiksa (114 surah, 6.236 ayat) sebelum dipakai dan disimpan.
async function loadJsonOnce(url) {
  const request = new Request(url);
  if ('caches' in window) {
    const cached = await caches.match(request).catch(() => null);
    if (cached) {
      try { return validateSearchIndex(await cached.json()); } catch { /* cache rusak: unduh ulang */ }
    }
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(request, { signal: controller.signal });
    if (!response.ok) throw new Error(`Data pencarian gagal dimuat (${response.status})`);
    const copy = response.clone();
    const data = validateSearchIndex(await response.json());
    if ('caches' in window) await caches.open('nurquran-data-v1').then((cache) => cache.put(request, copy)).catch(() => {});
    return data;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Data pencarian tidak terunduh. Periksa koneksi internet, lalu coba lagi.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function loadSearchIndex(kind) {
  if (indexes[kind]) return indexes[kind];
  indexes[kind] = loadJsonOnce(new URL(`/data/search-${kind}.json`, location.origin).href).then((result) => {
    const rows = [];
    let index = 0;
    result.counts.forEach((count, surahIndex) => {
      const surah = surahIndex + 1;
      for (let ayah = 1; ayah <= count; ayah += 1) {
        let text = result.text[index++];
        if (kind === 'ar' && surah !== 1 && ayah === 1) text = text.replace(/^بسم الله الرحمن الرحيم\s*/, '');
        rows.push({ surah, ayah, text, norm: kind === 'ar' ? normalizeArabic(text) : normalizeLatin(text) });
      }
    });
    if (rows.length < 6000) throw new Error('Data pencarian tidak lengkap.');
    return rows;
  }).catch((error) => {
    delete indexes[kind];
    throw error;
  });
  return indexes[kind];
}

export function searchIndexReady(kind) {
  return Boolean(indexes[kind]);
}

function simplifyName(name) {
  return normalizeLatin(name).replace(/^(al|an|ar|as|at|ad|az|asy|ash)[\s-]+/, '').replace(/[\s-]/g, '');
}

// "2:255", "2 255", "al-baqarah 255", "baqarah:255", "yasin 1" → { surah, ayah }
export function parseReference(query, surahs) {
  const text = query.trim();
  let match = text.match(/^(\d{1,3})\s*[:.\s]\s*(\d{1,3})$/);
  if (match) return checkRef(Number(match[1]), Number(match[2]), surahs);
  match = text.match(/^(.+?)\s*[:.\s]\s*(\d{1,3})$/);
  if (!match || /^\d+$/.test(match[1])) return null;
  const wanted = simplifyName(match[1]);
  if (wanted.length < 3) return null;
  const surah = surahs.find((item) => simplifyName(item.namaLatin) === wanted)
    ?? surahs.find((item) => simplifyName(item.namaLatin).startsWith(wanted));
  return surah ? checkRef(surah.nomor, Number(match[2]), surahs) : null;
}

function checkRef(surahNumber, ayah, surahs) {
  const surah = surahs.find((item) => item.nomor === surahNumber);
  if (!surah || ayah < 1 || ayah > surah.jumlahAyat) return null;
  return { surah: surahNumber, ayah };
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function queryTerms(query, kind) {
  const normalized = kind === 'ar' ? normalizeArabic(query) : normalizeLatin(query);
  return [...new Set(normalized.split(/\s+/).filter((term) => term.length >= (kind === 'ar' ? 2 : 2)))];
}

// Semua kata harus ada; hasil diurutkan sesuai urutan mushaf.
export function searchVerses(rows, terms) {
  if (!terms.length) return [];
  return rows.filter((row) => terms.every((term) => row.norm.includes(term)));
}

// Pola sorot pada teks asli: huruf Arab boleh diselingi harakat; huruf Latin tidak peka besar-kecil.
export function highlightPattern(terms, kind) {
  if (!terms.length) return null;
  const parts = terms.map((term) => {
    if (kind !== 'ar') return escapeRegExp(term);
    return [...term].map((char) => {
      const letter = char === 'ا' ? '[اأإآٱ]' : char === 'ي' ? '[يىئ]' : char === 'ه' ? '[هة]' : char === 'و' ? '[وؤ]' : escapeRegExp(char);
      return `${letter}[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*`;
    }).join('');
  });
  return new RegExp(`(${parts.sort((a, b) => b.length - a.length).join('|')})`, kind === 'ar' ? 'g' : 'gi');
}
