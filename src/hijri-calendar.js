// Kalender Hijriah Indonesia dengan kriteria MABIMS (dipakai Kemenag sejak 2022):
// bulan baru dimulai esok hari bila saat matahari terbenam setelah ijtimak
// tinggi hilal (geosentrik) minimal 3° dan elongasi minimal 6,4°. Bila tidak, bulan berjalan digenapkan 30 hari.
// Hasil hisab ini bisa berbeda dari keputusan sidang isbat bila hilal di ambang batas.
import {
  AngleFromSun, Body, EquatorFromVector, GeoVector, Horizon, MakeTime, Observer,
  RotateVector, Rotation_EQJ_EQD, SearchMoonPhase, SearchRiseSet,
} from 'astronomy-engine';

export const HIJRI_MONTHS = ['Muharram', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Sya’ban', 'Ramadhan', 'Syawal', 'Dzulqa’dah', 'Dzulhijjah'];

const DAY_MS = 86400000;
const WIB_OFFSET_MS = 7 * 3600000;
const MIN_ALTITUDE = 3;
const MIN_ELONGATION = 6.4;
// Wilayah paling barat Indonesia (Aceh) mendapat posisi hilal tertinggi, sehingga menjadi acuan.
const REFERENCE = new Observer(5.55, 95.32, 0);

const startCache = new Map();

// Nomor hari sipil menurut WIB (hari ke-n sejak 1 Januari 1970).
export function wibDayNumber(date) {
  return Math.floor((date.getTime() + WIB_OFFSET_MS) / DAY_MS);
}

function wibNoonOf(dayNumber) {
  return new Date(dayNumber * DAY_MS - WIB_OFFSET_MS + 12 * 3600000);
}

// Hari pertama bulan Hijriah yang diawali ijtimak ini.
function monthStartDay(conjunction) {
  const key = conjunction.ut.toFixed(6);
  if (startCache.has(key)) return startCache.get(key);
  const conjunctionDay = wibDayNumber(conjunction.date);
  const sunset = SearchRiseSet(Body.Sun, REFERENCE, -1, MakeTime(wibNoonOf(conjunctionDay)), 1);
  let visible = false;
  if (sunset && conjunction.ut < sunset.ut) {
    // Tinggi dan elongasi geosentrik, sesuai Kalender Hijriah Indonesia terbitan Kemenag
    // (dicocokkan dengan 1 Rajab 1447 = 21 Des 2025 dan 1 Rajab 1448 = 10 Des 2026).
    const direction = EquatorFromVector(RotateVector(Rotation_EQJ_EQD(sunset), GeoVector(Body.Moon, sunset, true)));
    const altitude = Horizon(sunset, REFERENCE, direction.ra, direction.dec).altitude;
    const elongation = AngleFromSun(Body.Moon, sunset);
    visible = altitude >= MIN_ALTITUDE && elongation >= MIN_ELONGATION;
  }
  const start = conjunctionDay + (visible ? 1 : 2);
  startCache.set(key, start);
  return start;
}

// Angka bulan dan tahun Hijriah diambil dari kalender Umm al-Qura pada pertengahan bulan,
// yang selalu jatuh pada bulan yang sama dengan hisab Indonesia.
function monthNumberAt(dayNumber) {
  const formatter = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', year: 'numeric', timeZone: 'UTC' });
  if (!formatter.resolvedOptions().calendar.startsWith('islamic')) return null;
  const parts = Object.fromEntries(formatter.formatToParts(new Date(dayNumber * DAY_MS + 12 * 3600000)).map((part) => [part.type, part.value]));
  const month = Number(parts.month);
  const year = Number(parts.year);
  return month && year ? { month, year } : null;
}

// Tanggal Hijriah Indonesia untuk tanggal sipil (menurut WIB) dari `date`.
export function indonesianHijriDate(date = new Date()) {
  const today = wibDayNumber(date);
  let search = MakeTime(new Date(date.getTime() - 70 * DAY_MS));
  let currentStart = null;
  for (let i = 0; i < 4; i += 1) {
    const conjunction = SearchMoonPhase(0, search, 40);
    if (!conjunction) break;
    const start = monthStartDay(conjunction);
    if (start > today) break;
    currentStart = start;
    search = conjunction.AddDays(1);
  }
  if (currentStart === null) return null;
  const number = monthNumberAt(currentStart + 14);
  if (!number) return null;
  return { day: today - currentStart + 1, month: number.month, year: number.year, monthName: HIJRI_MONTHS[number.month - 1] };
}
