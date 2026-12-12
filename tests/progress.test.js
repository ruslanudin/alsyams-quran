import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import searchData from '../public/data/search-id.json';
import {
  globalIndex, markAyahsRead, progressSummary, setDailyTarget, startNewKhatam,
} from '../src/progress.js';

const COUNTS = searchData.counts;

// Awal setiap juz menurut Mushaf Madinah.
const JUZ_STARTS = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

function allAyahs() {
  const list = [];
  COUNTS.forEach((count, index) => {
    for (let ayah = 1; ayah <= count; ayah += 1) list.push([index + 1, ayah]);
  });
  return list;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 12, 9, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('globalIndex dan jumlah ayat', () => {
  it('ada 114 surah dan 6.236 ayat', () => {
    expect(COUNTS).toHaveLength(114);
    expect(COUNTS.reduce((sum, count) => sum + count, 0)).toBe(6236);
  });

  it('jumlah ayat per surah sama dengan data pencarian', () => {
    COUNTS.forEach((count, index) => {
      const surah = index + 1;
      expect(globalIndex(surah, count) - globalIndex(surah, 1) + 1).toBe(count);
      if (surah < 114) expect(globalIndex(surah + 1, 1)).toBe(globalIndex(surah, count) + 1);
    });
  });

  it('ayat pertama dan terakhir', () => {
    expect(globalIndex(1, 1)).toBe(0);
    expect(globalIndex(2, 1)).toBe(7);
    expect(globalIndex(114, 6)).toBe(6235);
  });
});

describe('markAyahsRead', () => {
  it('daftar kosong dan ayat tidak valid diabaikan', () => {
    expect(markAyahsRead([])).toEqual({ reachedTarget: false, completedKhatam: false });
    expect(markAyahsRead([[0, 1], [115, 1], [1, 8], [2, 0]])).toEqual({ reachedTarget: false, completedKhatam: false });
    expect(progressSummary().todayAyat).toBe(0);
  });

  it('Al-Fatihah adalah tepat satu halaman', () => {
    markAyahsRead(COUNTS[0] ? Array.from({ length: 7 }, (_, i) => [1, i + 1]) : []);
    const summary = progressSummary();
    expect(summary.todayAyat).toBe(7);
    expect(summary.todayPages).toBe(1);
  });

  it('memberi tahu saat target harian tercapai, hanya sekali', () => {
    const page1 = Array.from({ length: 7 }, (_, i) => [1, i + 1]);
    const page2 = Array.from({ length: 5 }, (_, i) => [2, i + 1]);
    expect(markAyahsRead(page1).reachedTarget).toBe(false);
    expect(markAyahsRead(page2).reachedTarget).toBe(true);
    expect(markAyahsRead([[2, 6]]).reachedTarget).toBe(false);
  });

  it('ayat yang sama tidak dihitung dua kali dalam sehari', () => {
    markAyahsRead([[1, 1], [1, 2]]);
    markAyahsRead([[1, 1], [1, 2]]);
    expect(progressSummary().todayAyat).toBe(2);
  });

  it('seluruh mushaf = 604 halaman, 30 juz, dan khatam', () => {
    const result = markAyahsRead(allAyahs());
    expect(result.completedKhatam).toBe(true);
    const summary = progressSummary();
    expect(summary.todayPages).toBeCloseTo(604, 1);
    expect(summary.khatamAyat).toBe(6236);
    expect(summary.khatamPercent).toBe(1);
    expect(summary.juz).toHaveLength(30);
    expect(summary.juz.every((value) => value === 1)).toBe(true);
  });

  it('batas setiap juz sesuai Mushaf Madinah', () => {
    const ayahs = allAyahs();
    JUZ_STARTS.forEach(([surah, ayah], juz) => {
      localStorage.clear();
      const start = globalIndex(surah, ayah);
      const next = JUZ_STARTS[juz + 1];
      const end = next ? globalIndex(next[0], next[1]) : 6236;
      markAyahsRead(ayahs.slice(start, end));
      const summary = progressSummary();
      expect(summary.juz[juz], `juz ${juz + 1}`).toBe(1);
      summary.juz.forEach((value, other) => { if (other !== juz) expect(value, `juz ${other + 1}`).toBe(0); });
    });
  });
});

describe('target, hari beruntun, dan khatam baru', () => {
  it('target default 2 halaman; nilai yang tidak tersedia ditolak', () => {
    expect(progressSummary().target).toBe(2);
    setDailyTarget(3);
    expect(progressSummary().target).toBe(2);
    setDailyTarget(5);
    expect(progressSummary().target).toBe(5);
  });

  it('hari beruntun dihitung dari kemarin bila hari ini belum mencapai target', () => {
    setDailyTarget(1);
    const fatihah = Array.from({ length: 7 }, (_, i) => [1, i + 1]);
    vi.setSystemTime(new Date(2026, 11, 10, 9, 0));
    markAyahsRead(fatihah);
    vi.setSystemTime(new Date(2026, 11, 11, 9, 0));
    markAyahsRead(fatihah);
    vi.setSystemTime(new Date(2026, 11, 12, 9, 0));
    expect(progressSummary().streak).toBe(2);
    markAyahsRead(fatihah);
    expect(progressSummary().streak).toBe(3);
  });

  it('hari yang terlewat memutus rangkaian', () => {
    setDailyTarget(1);
    const fatihah = Array.from({ length: 7 }, (_, i) => [1, i + 1]);
    vi.setSystemTime(new Date(2026, 11, 9, 9, 0));
    markAyahsRead(fatihah);
    vi.setSystemTime(new Date(2026, 11, 12, 9, 0));
    expect(progressSummary().streak).toBe(0);
  });

  it('khatam baru menambah hitungan hanya bila khatam sebelumnya selesai', () => {
    markAyahsRead([[1, 1]]);
    startNewKhatam();
    expect(progressSummary().khatamCount).toBe(0);
    expect(progressSummary().khatamAyat).toBe(0);
    markAyahsRead(allAyahs());
    startNewKhatam();
    expect(progressSummary().khatamCount).toBe(1);
    expect(progressSummary().khatamAyat).toBe(0);
  });

  it('data rusak tidak membuat aplikasi gagal', () => {
    localStorage.setItem('nurquran-progress', '{bukan json');
    expect(progressSummary().target).toBe(2);
    localStorage.setItem('nurquran-progress', JSON.stringify({ bits: '###', target: 99, days: 5 }));
    const summary = progressSummary();
    expect(summary.target).toBe(2);
    expect(summary.khatamAyat).toBe(0);
  });
});
