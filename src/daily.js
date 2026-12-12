// Logika harian tanpa DOM dan tanpa penyimpanan: batas pagi/petang Al-Ma'tsurat, hari dzikir, rekap
// berturut-turut, pencarian Latin longgar, serta pilihan Asma hari ini dan Hadis pekan ini.
// Dipisah dari main.js agar bisa dites.
import { normalizeArabic } from './search.js';

// "2026-12-12" menurut zona waktu perangkat.
export function localDayString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function shiftDay(day, delta) {
  const [year, month, date] = day.split('-').map(Number);
  return localDayString(new Date(year, month - 1, date + delta));
}

// Nomor hari lokal sejak 1 Januari 1970 (hari ke-0 adalah Kamis).
export function localDayNumber(date = new Date()) {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}

/* ---------- Al-Ma'tsurat ---------- */

// Perkiraan bila lokasi belum diatur: Subuh 04.30, Ashar 15.00.
export function defaultAlmatsuratBoundaries(now = new Date()) {
  const at = (hour, minute) => {
    const date = new Date(now);
    date.setHours(hour, minute, 0, 0);
    return date;
  };
  return { fajr: at(4, 30), asr: at(15, 0) };
}

// Pagi: sejak Subuh sampai sebelum Ashar. Selebihnya petang.
export function almatsuratPeriodAt(now, { fajr, asr }) {
  return now >= fajr && now < asr ? 'pagi' : 'petang';
}

// Dzikir petang yang dibaca lewat tengah malam (sebelum Subuh) masih dihitung untuk hari sebelumnya.
export function almatsuratDayFor(now, period, fajr) {
  if (period === 'petang' && now < fajr) return shiftDay(localDayString(now), -1);
  return localDayString(now);
}

// Riwayat: { "2026-12-12": { pagi: ["sughra"], petang: ["kubra"] } }. Mengubah history langsung.
export function setAlmatsuratHistory(history, day, period, version, complete) {
  const versions = new Set(history[day]?.[period] ?? []);
  if (complete) versions.add(version);
  else versions.delete(version);
  history[day] = { ...history[day], [period]: [...versions] };
  if (!versions.size) delete history[day][period];
  if (!Object.keys(history[day]).length) delete history[day];
}

// Hari berturut-turut untuk satu waktu; bila hari ini belum selesai, hitung sampai kemarin.
export function almatsuratStreakFrom(history, period, today) {
  const doneOn = (day) => Boolean(history[day]?.[period]?.length);
  let day = doneOn(today) ? today : shiftDay(today, -1);
  let streak = 0;
  while (doneOn(day) && streak < 3660) {
    streak += 1;
    day = shiftDay(day, -1);
  }
  const lastWeek = Array.from({ length: 7 }, (_, i) => shiftDay(today, -i)).filter(doneOn).length;
  return { streak, lastWeek };
}

/* ---------- Asmaul Husna & Hadis Arbain ---------- */

// Pencarian Latin longgar: "rahim", "Ar-Rahiim", dan "ar rahim" dianggap sama; begitu pula
// huruf ganda ("qudus" = "Al Quddus", "jabar" = "Al Jabbar").
export function looseLatin(text) {
  return String(text).toLocaleLowerCase('id').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]/g, '').replace(/([a-z])\1+/g, '$1');
}

// Pencarian Asmaul Husna: nomor urut (tepat), arti, nama Latin (longgar), atau huruf Arab (tanpa harakat).
// item: { urutan, latin, arti, arabWithHarakat }. Kata kosong cocok dengan semua.
export function asmaMatcher(query) {
  const raw = String(query ?? '').trim();
  if (!raw) return () => true;
  if (/^\d+$/.test(raw)) return (item) => item.urutan === Number(raw);
  const term = raw.toLocaleLowerCase('id');
  const loose = looseLatin(raw);
  const arabicTerm = normalizeArabic(term);
  return (item) => item.arti.toLocaleLowerCase('id').includes(term)
    || Boolean(loose && looseLatin(item.latin).includes(loose))
    || Boolean(arabicTerm && normalizeArabic(item.arabWithHarakat).includes(arabicTerm));
}

// Pencarian Hadis Arbain: nomor (tepat), judul, perawi, terjemahan, sumber, atau teks Arab (tanpa harakat).
export function arbainMatcher(query) {
  const raw = String(query ?? '').trim();
  if (!raw) return () => true;
  if (/^\d+$/.test(raw)) return (hadith) => hadith.number === Number(raw);
  const term = raw.toLocaleLowerCase('id');
  const arabicTerm = normalizeArabic(term);
  return (hadith) => `${hadith.title} ${hadith.narrator} ${hadith.meaning} ${hadith.source}`.toLocaleLowerCase('id').includes(term)
    || Boolean(arabicTerm && normalizeArabic(hadith.arabic).includes(arabicTerm));
}

// Berganti setiap hari, berurutan.
export function dailyIndex(length, date = new Date()) {
  return localDayNumber(date) % length;
}

// Berganti setiap Senin, berurutan.
export function weeklyIndex(length, date = new Date()) {
  const week = Math.floor((localDayNumber(date) - 4) / 7); // hari ke-4 sejak 1 Jan 1970 adalah Senin
  return ((week % length) + length) % length;
}
