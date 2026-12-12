import { describe, expect, it } from 'vitest';
import {
  clearPrayerLocation, formatPrayerTime, getPrayerSchedule, isValidPrayerLocation,
  loadPrayerLocation, resolveTimeZone, savePrayerLocation,
} from '../src/prayer-times.js';

const JAKARTA = { latitude: -6.2088, longitude: 106.8456 };
const MAKASSAR = { latitude: -5.1477, longitude: 119.4327 };
const JAYAPURA = { latitude: -2.5337, longitude: 140.7181 };

describe('lokasi', () => {
  it('memeriksa batas koordinat', () => {
    expect(isValidPrayerLocation(JAKARTA)).toBe(true);
    expect(isValidPrayerLocation({ latitude: 91, longitude: 0 })).toBe(false);
    expect(isValidPrayerLocation({ latitude: 0, longitude: -181 })).toBe(false);
    expect(isValidPrayerLocation({ latitude: '1', longitude: 2 })).toBe(false);
    expect(isValidPrayerLocation(null)).toBe(false);
  });

  it('menyimpan, memuat, dan menghapus lokasi', () => {
    expect(loadPrayerLocation()).toBeNull();
    savePrayerLocation({ ...JAKARTA, name: 'Jakarta' });
    expect(loadPrayerLocation()).toMatchObject(JAKARTA);
    clearPrayerLocation();
    expect(loadPrayerLocation()).toBeNull();
  });

  it('menolak koordinat tidak valid dan data rusak', () => {
    expect(() => savePrayerLocation({ latitude: 100, longitude: 0 })).toThrow();
    localStorage.setItem('nurquran-prayer-location', '{rusak');
    expect(loadPrayerLocation()).toBeNull();
  });
});

describe('getPrayerSchedule', () => {
  it('zona waktu WIB, WITA, dan WIT', () => {
    const now = new Date('2026-12-12T03:00:00Z');
    expect(getPrayerSchedule(JAKARTA, now).timeZone).toBe('Asia/Jakarta');
    expect(getPrayerSchedule(MAKASSAR, now).timeZone).toBe('Asia/Makassar');
    expect(getPrayerSchedule(JAYAPURA, now).timeZone).toBe('Asia/Jayapura');
  });

  it('kota di ujung wilayah Indonesia tetap memakai zona waktu Indonesia', () => {
    expect(resolveTimeZone(5.8926, 95.3238)).toBe('Asia/Jakarta'); // Sabang
    expect(resolveTimeZone(6.08, 95.11)).toBe('Asia/Jakarta'); // Pulau Rondo
    expect(resolveTimeZone(-2.597, 140.66)).toBe('Asia/Jayapura'); // Abepura
    expect(resolveTimeZone(-2.62, 140.96)).toBe('Asia/Jayapura'); // Skouw
    expect(resolveTimeZone(-8.43, 140.97)).toBe('Asia/Jayapura'); // Sota, Merauke
  });

  it('wilayah negara tetangga tidak ikut dikoreksi', () => {
    expect(resolveTimeZone(7.0, 93.9)).toBe('Asia/Kolkata'); // Nikobar, India
    expect(resolveTimeZone(-2.68, 141.3)).toBe('Pacific/Port_Moresby'); // Vanimo, PNG
    expect(resolveTimeZone(-6.5, 140.95)).toBe('Pacific/Port_Moresby'); // tonjolan Sungai Fly, PNG
    expect(resolveTimeZone(1.55, 110.35, 'Asia/Pontianak')).toBe('Asia/Kuching'); // Kota Kuching, jauh dari perbatasan
  });

  it('di perbatasan Kalimantan–Sarawak, zona waktu perangkat menjadi penentu', () => {
    expect(resolveTimeZone(0.96, 110.36, 'Asia/Pontianak')).toBe('Asia/Pontianak'); // Entikong
    expect(resolveTimeZone(0.96, 110.36, 'Asia/Jakarta')).toBe('Asia/Pontianak');
    expect(resolveTimeZone(1.05, 111.84, 'Asia/Kuching')).toBe('Asia/Kuching'); // Lubok Antu, Malaysia
  });

  it('lima waktu shalat berurutan dan masuk akal untuk Jakarta', () => {
    const schedule = getPrayerSchedule(JAKARTA, new Date('2026-12-12T03:00:00Z'));
    expect(schedule.date).toBe('2026-12-12');
    expect(schedule.prayers.map((prayer) => prayer.name)).toEqual(['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya']);
    const times = [schedule.imsak, schedule.prayers[0].time, schedule.sunrise, ...schedule.prayers.slice(1).map((p) => p.time)];
    for (let i = 1; i < times.length; i += 1) expect(times[i].getTime()).toBeGreaterThan(times[i - 1].getTime());
    expect(schedule.prayers[0].time.getTime() - schedule.imsak.getTime()).toBe(10 * 60_000);

    const hour = (date) => Number(formatPrayerTime(date, schedule.timeZone).slice(0, 2));
    expect(hour(schedule.prayers[0].time)).toBe(4); // Subuh
    expect(hour(schedule.prayers[1].time)).toBe(11); // Dzuhur
    expect(hour(schedule.prayers[3].time)).toBe(18); // Maghrib
  });

  it('tanggal mengikuti zona waktu lokasi, bukan zona waktu perangkat', () => {
    // 23.30 UTC = 06.30 WIB keesokan harinya.
    expect(getPrayerSchedule(JAKARTA, new Date('2026-12-12T23:30:00Z')).date).toBe('2026-12-13');
  });

  it('koordinat tidak valid ditolak', () => {
    expect(() => getPrayerSchedule({ latitude: 200, longitude: 0 })).toThrow();
  });
});

describe('formatPrayerTime', () => {
  it('format 24 jam dua digit', () => {
    expect(formatPrayerTime(new Date('2026-12-12T22:05:00Z'), 'Asia/Jakarta')).toMatch(/^05[.:]05$/);
  });
});
