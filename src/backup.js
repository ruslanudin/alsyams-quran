// Cadangan data pengguna: semua data aplikasi ada di localStorage dengan awalan "nurquran-".
// Dicadangkan ke satu file JSON, dipulihkan di perangkat lain, atau dihapus seluruhnya.
// Fungsi di sini menerima storage sebagai parameter agar bisa dites tanpa browser.
import { MUTABAAH_KEY, mutabaahDataLine } from './mutabaah.js';

export const BACKUP_FORMAT = 'alsyams-quran-backup';
export const BACKUP_VERSION = 1;
const PREFIX = 'nurquran-';
const KEY_PATTERN = /^nurquran-[a-z0-9-]+$/;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_VALUE_LENGTH = 1024 * 1024;

// Tidak ikut dicadangkan karena hanya berlaku di perangkat ini:
// daftar audio yang sudah diunduh (filenya tidak ikut), pilihan notifikasi pengingat shalat dan mutabaah
// beserta tanggal notifikasi mutabaah terakhir (izin notifikasi per perangkat), dan kapan ajakan pasang
// aplikasi terakhir ditutup.
const DEVICE_ONLY = new Set([
  'nurquran-audio-offline', 'nurquran-prayer-reminders', 'nurquran-mutabaah-notify', 'nurquran-mutabaah-notified',
  'nurquran-install-later',
]);

function appKeys(storage) {
  const keys = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key?.startsWith(PREFIX)) keys.push(key);
  }
  return keys.sort();
}

const portable = (key) => KEY_PATTERN.test(key) && !DEVICE_ONLY.has(key);

export function collectBackup(storage, { now = new Date(), appVersion = '' } = {}) {
  const data = {};
  for (const key of appKeys(storage)) {
    if (!portable(key)) continue;
    const value = storage.getItem(key);
    if (typeof value === 'string') data[key] = value;
  }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, appVersion, exportedAt: now.toISOString(), data };
}

export function backupFileName(now = new Date()) {
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `alsyams-quran-cadangan-${day}.json`;
}

// Membaca isi file cadangan. Melempar Error berpesan jelas bila file bukan cadangan yang sah.
export function parseBackup(text) {
  if (typeof text !== 'string' || !text.trim()) throw new Error('File cadangan kosong.');
  if (text.length > MAX_FILE_BYTES) throw new Error('File terlalu besar untuk sebuah cadangan.');
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    throw new Error('File ini bukan file cadangan Alsyams Qur\'an.');
  }
  if (!backup || typeof backup !== 'object' || backup.format !== BACKUP_FORMAT || !backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) {
    throw new Error('File ini bukan file cadangan Alsyams Qur\'an.');
  }
  if (!Number.isInteger(backup.version) || backup.version > BACKUP_VERSION) {
    throw new Error('Cadangan dibuat oleh versi aplikasi yang lebih baru. Perbarui aplikasi terlebih dahulu.');
  }
  // Hanya kunci aplikasi berisi teks yang diterima; sisanya diabaikan.
  const data = {};
  for (const [key, value] of Object.entries(backup.data)) {
    if (portable(key) && typeof value === 'string' && value.length <= MAX_VALUE_LENGTH) data[key] = value;
  }
  if (!Object.keys(data).length) throw new Error('Cadangan ini tidak berisi data.');
  const exportedAt = new Date(backup.exportedAt);
  return {
    version: backup.version,
    appVersion: typeof backup.appVersion === 'string' ? backup.appVersion : '',
    exportedAt: Number.isNaN(exportedAt.getTime()) ? null : exportedAt,
    data,
  };
}

// Mengganti data aplikasi di perangkat dengan isi cadangan. Data khusus perangkat dibiarkan.
// Bila penyimpanan penuh di tengah jalan, data lama dikembalikan dan Error dilempar.
export function restoreBackup(storage, backup) {
  const previous = {};
  for (const key of appKeys(storage)) if (portable(key)) previous[key] = storage.getItem(key);
  try {
    Object.keys(previous).forEach((key) => storage.removeItem(key));
    for (const [key, value] of Object.entries(backup.data)) storage.setItem(key, value);
  } catch (error) {
    Object.keys(backup.data).forEach((key) => storage.removeItem(key));
    for (const [key, value] of Object.entries(previous)) {
      try { storage.setItem(key, value); } catch { /* sudah berusaha */ }
    }
    throw new Error(`Cadangan tidak dapat dipulihkan: ${error.message || 'penyimpanan perangkat penuh'}.`);
  }
}

// Menghapus semua data aplikasi di localStorage, termasuk data khusus perangkat.
export function clearAppData(storage) {
  appKeys(storage).forEach((key) => storage.removeItem(key));
}

function parse(value, fallback) {
  try { return JSON.parse(value) ?? fallback; } catch { return fallback; }
}

function bitCount(base64) {
  let text = '';
  try { text = atob(base64 || ''); } catch { return 0; }
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    let byte = text.charCodeAt(i);
    while (byte) { count += byte & 1; byte >>= 1; }
  }
  return count;
}

// Ringkasan isi data untuk ditampilkan sebelum memulihkan atau menghapus.
// data: { kunci: teks } (isi cadangan, atau data di perangkat lewat dataFromStorage).
export function summarizeData(data) {
  const lines = [];
  const has = (key) => typeof data[key] === 'string';
  if (has('nurquran-last-read') || has('nurquran-last-juz') || has('nurquran-resume')) lines.push('Penanda dan posisi terakhir dibaca');
  if (has('nurquran-progress')) {
    const progress = parse(data['nurquran-progress'], {});
    const percent = Math.floor((bitCount(progress?.bits) / 6236) * 100);
    const khatam = Number(progress?.khatam) || 0;
    const days = progress?.days && typeof progress.days === 'object' ? Object.keys(progress.days).length : 0;
    lines.push(`Progres tilawah: ${percent}% menuju khatam${khatam ? `, ${khatam}× khatam` : ''}${days ? `, catatan ${days} hari` : ''}`);
  }
  if (has('nurquran-saved')) {
    const saved = parse(data['nurquran-saved'], {});
    const items = Array.isArray(saved?.items) ? saved.items.length : 0;
    const collections = Array.isArray(saved?.collections) ? saved.collections.length : 0;
    if (items || collections > 1) lines.push(`${items} ayat tersimpan dalam ${collections} koleksi`);
  }
  const listCount = (key) => { const list = parse(data[key], []); return Array.isArray(list) ? list.length : 0; };
  if (listCount('nurquran-asma-hafal')) lines.push(`Hafalan Asmaul Husna: ${listCount('nurquran-asma-hafal')} dari 99`);
  if (listCount('nurquran-arbain-hafal')) lines.push(`Hafalan Hadis Arbain: ${listCount('nurquran-arbain-hafal')} dari 42`);
  if (has('nurquran-almatsurat-history')) {
    const history = parse(data['nurquran-almatsurat-history'], {});
    const days = history && typeof history === 'object' ? Object.keys(history).length : 0;
    if (days) lines.push(`Riwayat Al-Ma'tsurat: ${days} hari`);
  }
  if (has(MUTABAAH_KEY)) {
    const line = mutabaahDataLine(data[MUTABAAH_KEY]);
    if (line) lines.push(line);
  }
  if (has('nurquran-prayer-location')) {
    const location = parse(data['nurquran-prayer-location'], {});
    lines.push(`Lokasi jadwal shalat${location?.areaName ? `: ${location.areaName}` : ''}`);
  }
  if (has('nurquran-settings')) lines.push('Pengaturan tampilan dan bacaan');
  return lines;
}

export function dataFromStorage(storage) {
  return collectBackup(storage).data;
}
