// Pemeriksaan keutuhan data konten yang disimpan di dalam aplikasi.
import { describe, expect, it } from 'vitest';
import searchId from '../public/data/search-id.json';
import searchAr from '../public/data/search-ar.json';
import { ALMATSURAT_DHIKR, ALMATSURAT_ORDER, ALMATSURAT_QURAN } from '../src/almatsurat-data.js';
import { ARBAIN_HADITHS } from '../src/arbain-data.js';
import { ASMAUL_HUSNA_ARABIC } from '../src/asmaul-husna-arabic.js';
import { ASMAUL_HUSNA_DATA } from '../src/asmaul-husna-data.js';

describe('data pencarian', () => {
  it('terjemahan dan teks Arab sama-sama lengkap 6.236 ayat', () => {
    for (const data of [searchId, searchAr]) {
      expect(data.counts).toHaveLength(114);
      expect(data.text).toHaveLength(6236);
      expect(data.text.every((text) => typeof text === 'string' && text.trim())).toBe(true);
    }
    expect(searchAr.counts).toEqual(searchId.counts);
  });

  it('At-Taubah tidak diawali basmalah; surah lain (kecuali Al-Fatihah) diawali basmalah', () => {
    const firstIndex = (surah) => searchAr.counts.slice(0, surah - 1).reduce((sum, count) => sum + count, 0);
    const basmalah = /^بسم الله الرحمن الرحيم/;
    expect(searchAr.text[firstIndex(9)]).not.toMatch(basmalah);
    for (const surah of [2, 3, 36, 114]) expect(searchAr.text[firstIndex(surah)], `surah ${surah}`).toMatch(basmalah);
  });
});

describe('Asmaul Husna', () => {
  it('ada 99 nama lengkap dengan latin, arti, dan teks Arab', () => {
    expect(ASMAUL_HUSNA_DATA).toHaveLength(99);
    expect(ASMAUL_HUSNA_ARABIC).toHaveLength(99);
    for (const [latin, meaning, arabic] of ASMAUL_HUSNA_DATA) {
      expect(latin.trim()).not.toBe('');
      expect(meaning.trim()).not.toBe('');
      expect(arabic).toMatch(/[؀-ۿ]/);
    }
    expect(ASMAUL_HUSNA_ARABIC.every((text) => /[؀-ۿ]/.test(text))).toBe(true);
  });

  it('tidak ada nama yang kembar', () => {
    expect(new Set(ASMAUL_HUSNA_DATA.map(([latin]) => latin)).size).toBe(99);
  });
});

describe('Hadis Arbain', () => {
  it('ada 42 hadis bernomor 1 sampai 42 dengan isi lengkap', () => {
    expect(ARBAIN_HADITHS.map((hadith) => hadith.number)).toEqual(Array.from({ length: 42 }, (_, i) => i + 1));
    for (const hadith of ARBAIN_HADITHS) {
      for (const field of ['title', 'narrator', 'arabic', 'meaning', 'source']) {
        expect(String(hadith[field] ?? '').trim(), `hadis ${hadith.number} ${field}`).not.toBe('');
      }
      expect(hadith.arabic).toMatch(/[؀-ۿ]/);
    }
  });
});

describe("Al-Ma'tsurat", () => {
  it('setiap bacaan dalam urutan punya isi', () => {
    for (const [version, order] of Object.entries(ALMATSURAT_ORDER)) {
      for (const id of order) {
        expect(ALMATSURAT_QURAN[id] || ALMATSURAT_DHIKR[id], `${version}: ${id}`).toBeTruthy();
      }
      expect(new Set(order).size, `${version} tanpa duplikat`).toBe(order.length);
    }
  });

  it('rujukan ayat berada dalam batas surah', () => {
    for (const [id, item] of Object.entries(ALMATSURAT_QURAN)) {
      const count = searchId.counts[item.surah - 1];
      expect(item.start, id).toBeGreaterThanOrEqual(1);
      expect(item.end, id).toBeGreaterThanOrEqual(item.start);
      expect(item.end, id).toBeLessThanOrEqual(count);
      expect(item.count, id).toBeGreaterThanOrEqual(1);
    }
  });

  it('setiap dzikir punya teks Arab, arti, dan jumlah bacaan', () => {
    // Sebagian dzikir punya teks berbeda untuk pagi dan petang: { pagi, petang }.
    const variants = (value) => (value && typeof value === 'object' ? [value.pagi, value.petang] : [value]);
    for (const [id, item] of Object.entries(ALMATSURAT_DHIKR)) {
      for (const arabic of variants(item.arabic)) expect(arabic, id).toMatch(/[؀-ۿ]/);
      for (const meaning of variants(item.meaning)) expect(String(meaning ?? '').trim(), id).not.toBe('');
      expect(item.count, id).toBeGreaterThanOrEqual(1);
    }
  });
});
