import { describe, expect, it } from 'vitest';
import {
  highlightPattern, isArabicQuery, normalizeArabic, parseReference, queryTerms, searchVerses,
} from '../src/search.js';

const surahs = [
  { nomor: 1, namaLatin: 'Al-Fatihah', jumlahAyat: 7 },
  { nomor: 2, namaLatin: 'Al-Baqarah', jumlahAyat: 286 },
  { nomor: 36, namaLatin: 'Yasin', jumlahAyat: 83 },
  { nomor: 112, namaLatin: 'Al-Ikhlas', jumlahAyat: 4 },
  { nomor: 114, namaLatin: 'An-Nas', jumlahAyat: 6 },
];

describe('normalizeArabic', () => {
  it('menghapus harakat dan menyeragamkan bentuk huruf', () => {
    expect(normalizeArabic('بِسْمِ اللَّهِ')).toBe('بسم الله');
    expect(normalizeArabic('أإآٱ')).toBe('اااا');
    expect(normalizeArabic('هُدًى')).toBe('هدي');
    expect(normalizeArabic('رَحْمَة')).toBe('رحمه');
    expect(normalizeArabic('مُؤْمِن')).toBe('مومن');
  });
});

describe('isArabicQuery', () => {
  it('mengenali huruf Arab', () => {
    expect(isArabicQuery('الله')).toBe(true);
    expect(isArabicQuery('rahmat')).toBe(false);
    expect(isArabicQuery('2:255')).toBe(false);
  });
});

describe('parseReference', () => {
  it('membaca format angka', () => {
    expect(parseReference('2:255', surahs)).toEqual({ surah: 2, ayah: 255 });
    expect(parseReference('2 255', surahs)).toEqual({ surah: 2, ayah: 255 });
    expect(parseReference(' 2.255 ', surahs)).toEqual({ surah: 2, ayah: 255 });
  });

  it('membaca nama surah dengan atau tanpa awalan', () => {
    expect(parseReference('al-baqarah 255', surahs)).toEqual({ surah: 2, ayah: 255 });
    expect(parseReference('baqarah:255', surahs)).toEqual({ surah: 2, ayah: 255 });
    expect(parseReference('Yasin 1', surahs)).toEqual({ surah: 36, ayah: 1 });
    expect(parseReference('ikhlas 4', surahs)).toEqual({ surah: 112, ayah: 4 });
    expect(parseReference('baqa 3', surahs)).toEqual({ surah: 2, ayah: 3 });
  });

  it('menolak rujukan di luar batas', () => {
    expect(parseReference('2:287', surahs)).toBeNull();
    expect(parseReference('2:0', surahs)).toBeNull();
    expect(parseReference('115:1', surahs)).toBeNull();
    expect(parseReference('ikhlas 5', surahs)).toBeNull();
  });

  it('menolak teks yang bukan rujukan', () => {
    expect(parseReference('rahmat', surahs)).toBeNull();
    expect(parseReference('255', surahs)).toBeNull();
    expect(parseReference('an 2', surahs)).toBeNull();
    expect(parseReference('tidakada 1', surahs)).toBeNull();
  });
});

describe('queryTerms', () => {
  it('memecah kata, mengecilkan huruf, membuang duplikat dan kata 1 huruf', () => {
    expect(queryTerms('Orang orang  BERIMAN a', 'id')).toEqual(['orang', 'beriman']);
  });

  it('menghapus tanda aksen dan tanda baca latin', () => {
    expect(queryTerms('ṣalāt, zakat!', 'id')).toEqual(['salat', 'zakat']);
  });

  it('menormalkan kata Arab', () => {
    expect(queryTerms('الرَّحْمَٰنِ', 'ar')).toEqual(['الرحمن']);
  });
});

describe('searchVerses', () => {
  const rows = [
    { surah: 1, ayah: 1, norm: 'dengan nama allah yang maha pengasih' },
    { surah: 1, ayah: 3, norm: 'yang maha pengasih lagi maha penyayang' },
    { surah: 2, ayah: 2, norm: 'kitab al quran ini tidak ada keraguan' },
  ];

  it('semua kata harus ada dan urutan mushaf dipertahankan', () => {
    expect(searchVerses(rows, ['pengasih']).map((row) => row.ayah)).toEqual([1, 3]);
    expect(searchVerses(rows, ['pengasih', 'penyayang']).map((row) => row.ayah)).toEqual([3]);
  });

  it('tanpa kata kunci tidak ada hasil', () => {
    expect(searchVerses(rows, [])).toEqual([]);
  });
});

describe('highlightPattern', () => {
  it('tanpa kata kunci mengembalikan null', () => {
    expect(highlightPattern([], 'id')).toBeNull();
  });

  it('latin tidak peka besar-kecil dan aman dari karakter regex', () => {
    const pattern = highlightPattern(['allah', 'a.b'], 'id');
    expect('Allah'.match(pattern)).toEqual(['Allah']);
    expect('axb'.match(pattern)).toBeNull();
  });

  it('kata Arab tetap cocok walau teks aslinya berharakat', () => {
    const pattern = highlightPattern(['الرحمن'], 'ar');
    expect('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ'.match(pattern)).toEqual(['الرَّحْمَٰنِ']);
  });

  it('alif biasa cocok dengan alif berhamzah', () => {
    const pattern = highlightPattern(['امن'], 'ar');
    expect('آمَنُوا'.match(pattern)).not.toBeNull();
  });
});
