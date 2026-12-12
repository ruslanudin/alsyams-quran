// Pemeriksaan data Al-Qur'an dari API sebelum dipakai atau disimpan untuk offline.
// Patokannya susunan baku mushaf: 114 surah, 6.236 ayat, 30 juz (lihat progress.js, yang dites terpisah).
// Data yang gagal diperiksa tidak ditampilkan dan tidak menimpa salinan lama yang sudah benar.
import { JUZ_STARTS, SURAH_AYAH_COUNTS } from './progress.js';

const TOTAL_AYAH = 6236;

export class DataError extends Error {
  constructor(message) {
    super(`Data dari server tidak sesuai susunan mushaf: ${message}`);
    this.name = 'DataError';
  }
}

function fail(message) {
  throw new DataError(message);
}

const isText = (value) => typeof value === 'string' && value.trim().length > 0;

export function ayahCountOf(surah) {
  const count = SURAH_AYAH_COUNTS[surah - 1];
  if (!count) fail(`nomor surah ${surah} di luar 1–114`);
  return count;
}

export function juzRange(juz) {
  if (!Number.isInteger(juz) || juz < 1 || juz > 30) fail(`nomor juz ${juz} di luar 1–30`);
  const start = JUZ_STARTS[juz - 1];
  const end = juz === 30 ? TOTAL_AYAH : JUZ_STARTS[juz];
  return { start, count: end - start };
}

// Nomor 1, 2, 3, … tanpa ada yang hilang, ganda, atau tertukar.
function checkSequence(numbers, count, label) {
  if (numbers.length !== count) fail(`${label}: ${numbers.length} ayat, seharusnya ${count}`);
  numbers.forEach((number, index) => {
    if (Number(number) !== index + 1) fail(`${label}: urutan ayat ke-${index + 1} bernomor ${number}`);
  });
}

function listOf(value, label) {
  if (!Array.isArray(value)) fail(`${label} tidak berisi daftar ayat`);
  return value;
}

// Kunci "surah:ayat" harus berurutan menurut susunan mushaf, mulai dari ayat global `start` (0 = Al-Fatihah:1).
const PREFIX = SURAH_AYAH_COUNTS.reduce((list, count) => { list.push(list.at(-1) + count); return list; }, [0]);
function globalOfKey(key) {
  const [surah, ayah] = String(key).split(':').map(Number);
  if (!surah || !ayah || surah > 114 || ayah > (SURAH_AYAH_COUNTS[surah - 1] ?? 0)) fail(`rujukan ayat ${key} tidak ada`);
  return PREFIX[surah - 1] + ayah - 1;
}

export function checkVerseKeys(keys, start, count, label) {
  if (keys.length !== count) fail(`${label}: ${keys.length} ayat, seharusnya ${count}`);
  keys.forEach((key, index) => {
    if (globalOfKey(key) !== start + index) fail(`${label}: ayat ke-${index + 1} adalah ${key}, urutannya tidak sesuai`);
  });
}

export function validateSurahList(result) {
  const list = listOf(result?.data, 'daftar surah');
  if (list.length !== 114) fail(`daftar surah berisi ${list.length}, seharusnya 114`);
  list.forEach((surah, index) => {
    if (surah.nomor !== index + 1) fail(`daftar surah ke-${index + 1} bernomor ${surah.nomor}`);
    if (surah.jumlahAyat !== SURAH_AYAH_COUNTS[index]) fail(`${surah.namaLatin}: ${surah.jumlahAyat} ayat, seharusnya ${SURAH_AYAH_COUNTS[index]}`);
  });
}

export function validateSurah(result, number) {
  const surah = result?.data;
  const label = `surah ${number}`;
  if (surah?.nomor !== number) fail(`${label}: data yang diterima untuk surah ${surah?.nomor}`);
  const count = ayahCountOf(number);
  const ayat = listOf(surah.ayat, label);
  checkSequence(ayat.map((ayah) => ayah.nomorAyat), count, label);
  ayat.forEach((ayah) => {
    if (!isText(ayah.teksArab)) fail(`${label} ayat ${ayah.nomorAyat}: teks Arab kosong`);
    if (!isText(ayah.teksIndonesia)) fail(`${label} ayat ${ayah.nomorAyat}: terjemahan kosong`);
  });
}

export function validateTafsir(result, number) {
  const label = `tafsir surah ${number}`;
  if (result?.data?.nomor !== number) fail(`${label}: data yang diterima untuk surah ${result?.data?.nomor}`);
  checkSequence(listOf(result.data.tafsir, label).map((item) => item.ayat), ayahCountOf(number), label);
}

export function validateWajiz(result, number) {
  const label = `Tafsir Wajiz surah ${number}`;
  checkSequence(listOf(result?.data?.verses, label).map((verse) => verse.number?.inSurah), ayahCountOf(number), label);
}

export function validateCloudSurah(result, number) {
  const label = `terjemahan surah ${number}`;
  if (result?.data?.number !== number) fail(`${label}: data yang diterima untuk surah ${result?.data?.number}`);
  const ayahs = listOf(result.data.ayahs, label);
  checkSequence(ayahs.map((ayah) => ayah.numberInSurah), ayahCountOf(number), label);
  if (ayahs.some((ayah) => !isText(ayah.text))) fail(`${label}: ada teks kosong`);
}

export function validateCloudJuz(result, number) {
  const label = `juz ${number}`;
  const { start, count } = juzRange(number);
  const ayahs = listOf(result?.data?.ayahs, label);
  checkVerseKeys(ayahs.map((ayah) => `${ayah.surah?.number}:${ayah.numberInSurah}`), start, count, label);
  if (ayahs.some((ayah) => !isText(ayah.text))) fail(`${label}: ada teks kosong`);
}

export function validateChapters(result) {
  const chapters = listOf(result?.chapters, 'daftar surah');
  if (chapters.length !== 114) fail(`daftar surah berisi ${chapters.length}, seharusnya 114`);
  chapters.forEach((chapter, index) => {
    if (chapter.id !== index + 1 || chapter.verses_count !== SURAH_AYAH_COUNTS[index]) fail(`data surah ${index + 1} tidak sesuai`);
  });
}

export function validateCdnChapter(result, number) {
  checkVerseKeys(listOf(result?.verses, `surah ${number}`).map((verse) => verse.verse_key), PREFIX[number - 1] ?? -1, ayahCountOf(number), `surah ${number}`);
}

export function validateCdnJuz(result, number) {
  const { start, count } = juzRange(number);
  checkVerseKeys(listOf(result?.verses, `juz ${number}`).map((verse) => verse.verse_key), start, count, `juz ${number}`);
}

export function validateCdnPage(result, number) {
  const label = `halaman mushaf ${number}`;
  if (!Number.isInteger(number) || number < 1 || number > 604) fail(`${label} di luar 1–604`);
  const verses = listOf(result?.verses, label);
  if (!verses.length) fail(`${label} kosong`);
  const first = globalOfKey(verses[0].verse_key);
  // Ayat di satu halaman selalu bersambung tanpa celah.
  checkVerseKeys(verses.map((verse) => verse.verse_key), first, verses.length, label);
}

// Indeks pencarian (public/data/search-*.json): jumlah ayat per surah dan teks setiap ayat.
export function validateSearchIndex(result) {
  const counts = listOf(result?.counts, 'indeks pencarian');
  if (counts.length !== 114 || counts.some((count, index) => count !== SURAH_AYAH_COUNTS[index])) fail('indeks pencarian: jumlah ayat per surah tidak sesuai');
  const text = listOf(result.text, 'indeks pencarian');
  if (text.length !== TOTAL_AYAH || text.some((item) => !isText(item))) fail('indeks pencarian: teks ayat tidak lengkap');
  return result;
}

const VALIDATORS = [
  [/^https:\/\/equran\.id\/api\/v2\/surat$/, validateSurahList],
  [/^https:\/\/equran\.id\/api\/v2\/surat\/(\d+)$/, validateSurah],
  [/^https:\/\/equran\.id\/api\/v2\/tafsir\/(\d+)$/, validateTafsir],
  [/^https:\/\/api\.quran\.gading\.dev\/surah\/(\d+)$/, validateWajiz],
  [/^https:\/\/api\.alquran\.cloud\/v1\/surah\/(\d+)\//, validateCloudSurah],
  [/^https:\/\/api\.alquran\.cloud\/v1\/juz\/(\d+)\//, validateCloudJuz],
  [/^https:\/\/api\.qurancdn\.com\/api\/qdc\/chapters$/, validateChapters],
  [/^https:\/\/api\.qurancdn\.com\/api\/qdc\/verses\/by_chapter\/(\d+)$/, validateCdnChapter],
  [/^https:\/\/api\.qurancdn\.com\/api\/qdc\/verses\/by_juz\/(\d+)$/, validateCdnJuz],
  [/^https:\/\/api\.qurancdn\.com\/api\/qdc\/verses\/by_page\/(\d+)$/, validateCdnPage],
];

// Memeriksa jawaban API menurut alamatnya. Alamat yang tidak dikenal (mis. data audio) tidak diperiksa.
export function validateApiData(url, data) {
  const path = String(url).split('?')[0];
  for (const [pattern, validator] of VALIDATORS) {
    const match = path.match(pattern);
    if (match) {
      validator(data, match[1] === undefined ? undefined : Number(match[1]));
      break;
    }
  }
  return data;
}
