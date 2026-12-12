import { describe, expect, it } from 'vitest';
import searchAr from '../public/data/search-ar.json';
import searchId from '../public/data/search-id.json';
import { SURAH_AYAH_COUNTS } from '../src/progress.js';
import {
  DataError, juzRange, validateApiData, validateSearchIndex,
} from '../src/validate.js';

const ID = 'https://equran.id/api/v2';
const CLOUD = 'https://api.alquran.cloud/v1';
const CDN = 'https://api.qurancdn.com/api/qdc';

const surahData = (number, edit = (ayat) => ayat) => ({
  code: 200,
  data: {
    nomor: number,
    namaLatin: `Surah ${number}`,
    jumlahAyat: SURAH_AYAH_COUNTS[number - 1],
    ayat: edit(Array.from({ length: SURAH_AYAH_COUNTS[number - 1] }, (_, index) => ({
      nomorAyat: index + 1, teksArab: 'بِسْمِ', teksIndonesia: 'Dengan nama Allah', teksLatin: 'bismi',
    }))),
  },
});

// Semua rujukan "surah:ayat" dalam susunan mushaf, untuk membuat data juz dan halaman.
const ALL_KEYS = SURAH_AYAH_COUNTS.flatMap((count, index) => Array.from({ length: count }, (_, ayah) => [index + 1, ayah + 1]));

describe('validasi data surah (EQuran.id)', () => {
  it('menerima surah yang lengkap dan berurutan', () => {
    for (const number of [1, 2, 9, 36, 114]) expect(() => validateApiData(`${ID}/surat/${number}`, surahData(number))).not.toThrow();
  });

  it('menolak ayat yang hilang, ganda, atau tertukar', () => {
    expect(() => validateApiData(`${ID}/surat/112`, surahData(112, (ayat) => ayat.slice(0, 3)))).toThrow(DataError);
    expect(() => validateApiData(`${ID}/surat/112`, surahData(112, (ayat) => [ayat[0], ayat[0], ayat[2], ayat[3]]))).toThrow(/urutan/);
    expect(() => validateApiData(`${ID}/surat/112`, surahData(112, (ayat) => [ayat[1], ayat[0], ayat[2], ayat[3]]))).toThrow(DataError);
  });

  it('menolak data surah lain atau teks kosong', () => {
    expect(() => validateApiData(`${ID}/surat/113`, surahData(112))).toThrow(/surah 112/);
    expect(() => validateApiData(`${ID}/surat/112`, surahData(112, (ayat) => ayat.map((ayah, i) => (i === 2 ? { ...ayah, teksArab: ' ' } : ayah))))).toThrow(/teks Arab kosong/);
    expect(() => validateApiData(`${ID}/surat/112`, { data: null })).toThrow(DataError);
  });

  it('daftar surah harus 114 dengan jumlah ayat baku', () => {
    const list = SURAH_AYAH_COUNTS.map((count, index) => ({ nomor: index + 1, namaLatin: `S${index + 1}`, jumlahAyat: count }));
    expect(() => validateApiData(`${ID}/surat`, { data: list })).not.toThrow();
    expect(() => validateApiData(`${ID}/surat`, { data: list.slice(0, 113) })).toThrow(/114/);
    const wrong = list.map((item) => (item.nomor === 2 ? { ...item, jumlahAyat: 285 } : item));
    expect(() => validateApiData(`${ID}/surat`, { data: wrong })).toThrow(/286/);
  });

  it('tafsir harus mencakup setiap ayat', () => {
    const tafsir = { data: { nomor: 112, tafsir: [1, 2, 3, 4].map((ayat) => ({ ayat, teks: 'x' })) } };
    expect(() => validateApiData(`${ID}/tafsir/112`, tafsir)).not.toThrow();
    expect(() => validateApiData(`${ID}/tafsir/112`, { data: { nomor: 112, tafsir: tafsir.data.tafsir.slice(1) } })).toThrow(DataError);
  });
});

describe('validasi juz dan halaman', () => {
  it('batas juz sesuai mushaf: juz 1 dari Al-Fatihah:1, juz 30 dari An-Naba:1, total 6.236', () => {
    expect(juzRange(1)).toEqual({ start: 0, count: 148 });
    expect(ALL_KEYS[juzRange(2).start]).toEqual([2, 142]);
    expect(ALL_KEYS[juzRange(30).start]).toEqual([78, 1]);
    expect(Array.from({ length: 30 }, (_, i) => juzRange(i + 1).count).reduce((a, b) => a + b, 0)).toBe(6236);
    expect(() => juzRange(31)).toThrow(DataError);
  });

  it('juz dari AlQuran Cloud harus lengkap dan berurutan', () => {
    const { start, count } = juzRange(30);
    const ayahs = ALL_KEYS.slice(start, start + count).map(([surah, ayah]) => ({ surah: { number: surah }, numberInSurah: ayah, text: 'x' }));
    expect(() => validateApiData(`${CLOUD}/juz/30/quran-uthmani`, { data: { ayahs } })).not.toThrow();
    expect(() => validateApiData(`${CLOUD}/juz/30/quran-uthmani`, { data: { ayahs: ayahs.slice(0, -1) } })).toThrow(DataError);
    expect(() => validateApiData(`${CLOUD}/juz/29/quran-uthmani`, { data: { ayahs } })).toThrow(DataError);
  });

  it('halaman mushaf harus berisi ayat yang bersambung', () => {
    const verses = [[2, 1], [2, 2], [2, 3], [2, 4], [2, 5]].map(([s, a]) => ({ verse_key: `${s}:${a}` }));
    expect(() => validateApiData(`${CDN}/verses/by_page/2?words=true`, { verses })).not.toThrow();
    const gap = verses.filter((verse) => verse.verse_key !== '2:3');
    expect(() => validateApiData(`${CDN}/verses/by_page/2?words=true`, { verses: gap })).toThrow(DataError);
    expect(() => validateApiData(`${CDN}/verses/by_page/605`, { verses })).toThrow(/604/);
  });

  it('ayat per surah dari QuranCDN (dipakai mushaf dan tajwid)', () => {
    const verses = [1, 2, 3, 4].map((ayah) => ({ verse_key: `112:${ayah}` }));
    expect(() => validateApiData(`${CDN}/verses/by_chapter/112?fields=text_uthmani_tajweed`, { verses })).not.toThrow();
    expect(() => validateApiData(`${CDN}/verses/by_chapter/113?fields=text_uthmani_tajweed`, { verses })).toThrow(DataError);
    expect(() => validateApiData(`${CDN}/verses/by_chapter/112`, { verses: [...verses, { verse_key: '112:5' }] })).toThrow(DataError);
  });
});

describe('validasi lain', () => {
  it('alamat yang tidak dikenal (mis. data audio) tidak diperiksa', () => {
    const data = { audio_files: [] };
    expect(validateApiData(`${CDN}/audio/reciters/7/audio_files?chapter=1`, data)).toBe(data);
  });

  it('indeks pencarian bawaan lolos pemeriksaan, versi terpotong ditolak', () => {
    expect(() => validateSearchIndex(searchId)).not.toThrow();
    expect(() => validateSearchIndex(searchAr)).not.toThrow();
    expect(() => validateSearchIndex({ ...searchId, text: searchId.text.slice(0, -1) })).toThrow(DataError);
  });
});
