import { describe, expect, it } from 'vitest';
import { ARBAIN_HADITHS } from '../src/arbain-data.js';
import { ASMAUL_HUSNA_ARABIC } from '../src/asmaul-husna-arabic.js';
import { ASMAUL_HUSNA_DATA } from '../src/asmaul-husna-data.js';
import {
  almatsuratDayFor, almatsuratPeriodAt, almatsuratStreakFrom, arbainMatcher, asmaMatcher, dailyIndex,
  defaultAlmatsuratBoundaries, localDayString, looseLatin, setAlmatsuratHistory, shiftDay, weeklyIndex,
} from '../src/daily.js';

// Sama seperti di main.js.
const asmaulHusna = ASMAUL_HUSNA_DATA.map(([latin, arti, arab], index) => ({
  urutan: index + 1, latin, arti, arab, arabWithHarakat: ASMAUL_HUSNA_ARABIC[index],
}));

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute);

describe('tanggal', () => {
  it('localDayString dan shiftDay melewati batas bulan dan tahun', () => {
    expect(localDayString(at(5, 10))).toBe('2026-12-05');
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDay('2028-03-01', -1)).toBe('2028-02-29');
  });
});

describe('batas pagi dan petang Al-Ma\'tsurat', () => {
  const bounds = { fajr: at(12, 4, 10), asr: at(12, 15, 5) };

  it('pagi sejak Subuh sampai sebelum Ashar', () => {
    expect(almatsuratPeriodAt(at(12, 4, 9), bounds)).toBe('petang');
    expect(almatsuratPeriodAt(at(12, 4, 10), bounds)).toBe('pagi');
    expect(almatsuratPeriodAt(at(12, 15, 4), bounds)).toBe('pagi');
    expect(almatsuratPeriodAt(at(12, 15, 5), bounds)).toBe('petang');
    expect(almatsuratPeriodAt(at(12, 23, 30), bounds)).toBe('petang');
  });

  it('perkiraan tanpa lokasi: Subuh 04.30, Ashar 15.00 pada hari yang sama', () => {
    const { fajr, asr } = defaultAlmatsuratBoundaries(at(12, 20));
    expect([fajr.getDate(), fajr.getHours(), fajr.getMinutes()]).toEqual([12, 4, 30]);
    expect([asr.getDate(), asr.getHours(), asr.getMinutes()]).toEqual([12, 15, 0]);
  });

  it('petang lewat tengah malam (sebelum Subuh) dihitung untuk hari kemarin', () => {
    const fajr = at(13, 4, 10);
    expect(almatsuratDayFor(at(13, 1), 'petang', fajr)).toBe('2026-12-12');
    expect(almatsuratDayFor(at(13, 1), 'pagi', fajr)).toBe('2026-12-13');
    expect(almatsuratDayFor(at(13, 18), 'petang', fajr)).toBe('2026-12-13');
  });
});

describe('riwayat dan rekap berturut-turut', () => {
  it('menandai dan membatalkan tanpa meninggalkan sisa kosong', () => {
    const history = {};
    setAlmatsuratHistory(history, '2026-12-12', 'pagi', 'sughra', true);
    setAlmatsuratHistory(history, '2026-12-12', 'pagi', 'kubra', true);
    expect(history).toEqual({ '2026-12-12': { pagi: ['sughra', 'kubra'] } });
    setAlmatsuratHistory(history, '2026-12-12', 'pagi', 'sughra', false);
    setAlmatsuratHistory(history, '2026-12-12', 'pagi', 'kubra', false);
    expect(history).toEqual({});
  });

  it('menghitung dari kemarin bila hari ini belum selesai', () => {
    const history = {};
    ['2026-12-09', '2026-12-10', '2026-12-11'].forEach((day) => setAlmatsuratHistory(history, day, 'pagi', 'sughra', true));
    expect(almatsuratStreakFrom(history, 'pagi', '2026-12-12')).toEqual({ streak: 3, lastWeek: 3 });
    setAlmatsuratHistory(history, '2026-12-12', 'pagi', 'kubra', true);
    expect(almatsuratStreakFrom(history, 'pagi', '2026-12-12')).toEqual({ streak: 4, lastWeek: 4 });
  });

  it('pagi dan petang dihitung terpisah; hari yang terlewat memutus rangkaian', () => {
    const history = {};
    setAlmatsuratHistory(history, '2026-12-12', 'petang', 'sughra', true);
    setAlmatsuratHistory(history, '2026-12-10', 'petang', 'sughra', true);
    expect(almatsuratStreakFrom(history, 'pagi', '2026-12-12').streak).toBe(0);
    expect(almatsuratStreakFrom(history, 'petang', '2026-12-12')).toEqual({ streak: 1, lastWeek: 2 });
  });

  it('rangkaian melewati pergantian bulan', () => {
    const history = {};
    ['2026-11-29', '2026-11-30', '2026-12-01'].forEach((day) => setAlmatsuratHistory(history, day, 'pagi', 'sughra', true));
    expect(almatsuratStreakFrom(history, 'pagi', '2026-12-01').streak).toBe(3);
  });
});

describe('pencarian Asmaul Husna', () => {
  const find = (query) => asmaulHusna.filter(asmaMatcher(query)).map((item) => item.urutan);

  it('looseLatin menyamakan ejaan', () => {
    expect(looseLatin('Ar-Rahiim')).toBe(looseLatin('ar rahim'));
    expect(looseLatin('Al-Quddūs')).toBe('alqudus');
  });

  it('huruf ganda tidak wajib diketik', () => {
    const quddus = asmaulHusna.find((item) => looseLatin(item.latin).includes('qudus')).urutan;
    expect(find('qudus')).toContain(quddus);
    expect(find('Al Quddus')).toContain(quddus);
    expect(find('jabar').length).toBeGreaterThan(0);
  });

  it('kata kosong menampilkan semua; nomor mencari tepat', () => {
    expect(find('  ')).toHaveLength(99);
    expect(find('1')).toEqual([1]);
    expect(find('99')).toEqual([99]);
  });

  it('mencari lewat nama Latin, arti, dan huruf Arab', () => {
    expect(find('rahim')).toContain(2);
    expect(find('Ar-Rahiim')).toContain(2);
    expect(find('pengasih')).toContain(1);
    expect(find('الرحيم')).toContain(2);
  });

  it('kata yang tidak ada tidak menghasilkan apa-apa', () => {
    expect(find('xyzxyz')).toEqual([]);
  });
});

describe('pencarian Hadis Arbain', () => {
  const find = (query) => ARBAIN_HADITHS.filter(arbainMatcher(query)).map((hadith) => hadith.number);

  it('nomor, kata, dan teks Arab', () => {
    expect(find('')).toHaveLength(42);
    expect(find('42')).toEqual([42]);
    expect(find('niat')).toContain(1);
    expect(find('بالنيات')).toContain(1);
    expect(find('xyzxyz')).toEqual([]);
  });
});

describe('Asma hari ini dan Hadis pekan ini', () => {
  it('Asma berganti tepat tengah malam', () => {
    expect(dailyIndex(99, at(12, 0, 1))).toBe(dailyIndex(99, at(12, 23, 59)));
    expect(dailyIndex(99, at(13, 0, 1))).toBe((dailyIndex(99, at(12, 23, 59)) + 1) % 99);
  });

  it('Hadis berganti setiap Senin dan sama sepanjang pekan', () => {
    // 14 Desember 2026 adalah Senin.
    expect(new Date(2026, 11, 14).getDay()).toBe(1);
    const week = weeklyIndex(42, at(14, 8));
    for (let day = 14; day <= 20; day += 1) expect(weeklyIndex(42, at(day, 12))).toBe(week);
    expect(weeklyIndex(42, at(13, 23))).toBe((week + 41) % 42);
    expect(weeklyIndex(42, at(21, 0, 1))).toBe((week + 1) % 42);
  });
});
