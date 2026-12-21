import { describe, expect, it } from 'vitest';
import {
  BACKUP_FORMAT, backupFileName, clearAppData, collectBackup, dataFromStorage, parseBackup, restoreBackup, summarizeData,
} from '../src/backup.js';
import { markAyahsRead } from '../src/progress.js';
import { DEFAULT_COLLECTION, saveItem } from '../src/saved.js';

function fillSampleData() {
  localStorage.setItem('nurquran-settings', JSON.stringify({ theme: 'dark', arabicLevel: 5 }));
  localStorage.setItem('nurquran-last-read', JSON.stringify({ surah: 2, ayah: 255 }));
  localStorage.setItem('nurquran-asma-hafal', JSON.stringify([1, 2, 3]));
  localStorage.setItem('nurquran-arbain-hafal', JSON.stringify([1]));
  localStorage.setItem('nurquran-almatsurat-history', JSON.stringify({ '2026-12-11': { pagi: ['sughra'] }, '2026-12-12': { petang: ['kubra'] } }));
  localStorage.setItem('nurquran-almatsurat-2026-12-12-sughra-pagi', JSON.stringify({ fatiha: 1 }));
  localStorage.setItem('nurquran-prayer-location', JSON.stringify({ latitude: -6.2, longitude: 106.8, areaName: 'Jakarta' }));
  localStorage.setItem('nurquran-tafsir-kind', 'wajiz');
  localStorage.setItem('nurquran-audio-offline', JSON.stringify({ '05': ['1:1'] }));
  localStorage.setItem('nurquran-prayer-reminders', 'true');
  localStorage.setItem('nurquran-mutabaah-notify', 'true');
  localStorage.setItem('nurquran-mutabaah-notified', '2026-12-12');
  localStorage.setItem('aplikasi-lain', 'jangan disentuh');
  saveItem({ surah: 2, ayah: 255, collections: [DEFAULT_COLLECTION], note: 'Ayat Kursi' });
  markAyahsRead(Array.from({ length: 7 }, (_, i) => [1, i + 1]));
}

const roundTrip = () => parseBackup(JSON.stringify(collectBackup(localStorage, { now: new Date(2026, 11, 12, 10), appVersion: '1.1' })));

describe('collectBackup', () => {
  it('mencadangkan semua data aplikasi, kecuali data khusus perangkat dan data aplikasi lain', () => {
    fillSampleData();
    const backup = collectBackup(localStorage, { now: new Date(2026, 11, 12, 10), appVersion: '1.1' });
    expect(backup.format).toBe(BACKUP_FORMAT);
    expect(backup.version).toBe(1);
    expect(backup.appVersion).toBe('1.1');
    const keys = Object.keys(backup.data);
    for (const key of ['nurquran-settings', 'nurquran-last-read', 'nurquran-saved', 'nurquran-progress', 'nurquran-asma-hafal',
      'nurquran-arbain-hafal', 'nurquran-almatsurat-history', 'nurquran-almatsurat-2026-12-12-sughra-pagi',
      'nurquran-prayer-location', 'nurquran-tafsir-kind']) {
      expect(keys, key).toContain(key);
    }
    expect(keys).not.toContain('nurquran-audio-offline');
    expect(keys).not.toContain('nurquran-prayer-reminders');
    expect(keys).not.toContain('nurquran-mutabaah-notify');
    expect(keys).not.toContain('nurquran-mutabaah-notified');
    expect(keys).not.toContain('aplikasi-lain');
  });

  it('nama file memuat tanggal', () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe('alsyams-quran-cadangan-2026-01-05.json');
  });
});

describe('parseBackup', () => {
  it('menolak file yang bukan cadangan', () => {
    expect(() => parseBackup('')).toThrow(/kosong/);
    expect(() => parseBackup('bukan json')).toThrow(/bukan file cadangan/);
    expect(() => parseBackup(JSON.stringify({ format: 'lain', data: {} }))).toThrow(/bukan file cadangan/);
    expect(() => parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, data: [] }))).toThrow(/bukan file cadangan/);
  });

  it('menolak cadangan dari versi aplikasi yang lebih baru', () => {
    expect(() => parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 2, data: { 'nurquran-settings': '{}' } }))).toThrow(/lebih baru/);
  });

  it('menolak cadangan tanpa data yang sah', () => {
    expect(() => parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, data: {} }))).toThrow(/tidak berisi data/);
  });

  it('hanya menerima kunci aplikasi berisi teks', () => {
    const backup = parseBackup(JSON.stringify({
      format: BACKUP_FORMAT,
      version: 1,
      exportedAt: 'bukan tanggal',
      data: {
        'nurquran-settings': '{}',
        'nurquran-progress': { bukan: 'teks' },
        'kunci-asing': 'x',
        'nurquran-Huruf_Besar': 'x',
        'nurquran-audio-offline': '{}',
      },
    }));
    expect(Object.keys(backup.data)).toEqual(['nurquran-settings']);
    expect(backup.exportedAt).toBeNull();
  });
});

describe('restoreBackup', () => {
  it('data kembali utuh setelah dicadangkan, dihapus, lalu dipulihkan', () => {
    fillSampleData();
    const before = dataFromStorage(localStorage);
    const backup = roundTrip();
    clearAppData(localStorage);
    expect(dataFromStorage(localStorage)).toEqual({});
    restoreBackup(localStorage, backup);
    expect(dataFromStorage(localStorage)).toEqual(before);
    expect(backup.exportedAt.getFullYear()).toBe(2026);
  });

  it('data lama diganti, data khusus perangkat dan aplikasi lain dibiarkan', () => {
    fillSampleData();
    const backup = parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, data: { 'nurquran-settings': '{"theme":"sepia"}' } }));
    restoreBackup(localStorage, backup);
    expect(localStorage.getItem('nurquran-settings')).toBe('{"theme":"sepia"}');
    expect(localStorage.getItem('nurquran-last-read')).toBeNull();
    expect(localStorage.getItem('nurquran-audio-offline')).not.toBeNull();
    expect(localStorage.getItem('aplikasi-lain')).toBe('jangan disentuh');
  });

  it('bila penyimpanan penuh, data lama dikembalikan', () => {
    fillSampleData();
    const before = dataFromStorage(localStorage);
    const backup = parseBackup(JSON.stringify({ format: BACKUP_FORMAT, version: 1, data: { 'nurquran-settings': '{}', 'nurquran-saved': '{}' } }));
    const realSet = localStorage.setItem.bind(localStorage);
    let calls = 0;
    localStorage.setItem = (key, value) => {
      calls += 1;
      if (calls === 2) throw new Error('QuotaExceededError');
      realSet(key, value);
    };
    try {
      expect(() => restoreBackup(localStorage, backup)).toThrow(/tidak dapat dipulihkan/);
    } finally {
      delete localStorage.setItem;
    }
    expect(dataFromStorage(localStorage)).toEqual(before);
  });
});

describe('clearAppData', () => {
  it('menghapus semua data aplikasi termasuk data khusus perangkat, tidak menyentuh aplikasi lain', () => {
    fillSampleData();
    clearAppData(localStorage);
    for (let i = 0; i < localStorage.length; i += 1) expect(localStorage.key(i).startsWith('nurquran-')).toBe(false);
    expect(localStorage.getItem('aplikasi-lain')).toBe('jangan disentuh');
  });
});

describe('summarizeData', () => {
  it('meringkas isi data dalam bahasa yang mudah dibaca', () => {
    fillSampleData();
    const lines = summarizeData(dataFromStorage(localStorage));
    expect(lines).toContain('Penanda dan posisi terakhir dibaca');
    expect(lines).toContain('Progres tilawah: 0% menuju khatam, catatan 1 hari');
    expect(lines).toContain('1 ayat tersimpan dalam 1 koleksi');
    expect(lines).toContain('Hafalan Asmaul Husna: 3 dari 99');
    expect(lines).toContain('Hafalan Hadis Arbain: 1 dari 42');
    expect(lines).toContain("Riwayat Al-Ma'tsurat: 2 hari");
    expect(lines).toContain('Lokasi jadwal shalat: Jakarta');
    expect(lines).toContain('Pengaturan tampilan dan bacaan');
  });

  it('data rusak tidak membuat ringkasan gagal', () => {
    expect(() => summarizeData({ 'nurquran-progress': 'rusak', 'nurquran-saved': '{', 'nurquran-asma-hafal': '"x"' })).not.toThrow();
    expect(summarizeData({})).toEqual([]);
  });
});
