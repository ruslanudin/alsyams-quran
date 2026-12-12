import { CalculationMethod, Coordinates, Madhab, PrayerTimes, Rounding } from 'adhan';
import tzLookup from 'tz-lookup';

const STORAGE_KEY = 'nurquran-prayer-location';
const REVERSE_GEOCODE_URL = 'https://nominatim.openstreetmap.org/reverse';
const PRAYERS = [
  ['Subuh', 'fajr'],
  ['Dzuhur', 'dhuhr'],
  ['Ashar', 'asr'],
  ['Maghrib', 'maghrib'],
  ['Isya', 'isha'],
];

export function isValidPrayerLocation(location) {
  return Number.isFinite(location?.latitude)
    && Number.isFinite(location?.longitude)
    && location.latitude >= -90
    && location.latitude <= 90
    && location.longitude >= -180
    && location.longitude <= 180;
}

export function loadPrayerLocation() {
  try {
    const location = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return isValidPrayerLocation(location) ? location : null;
  } catch {
    return null;
  }
}

export function savePrayerLocation(location) {
  if (!isValidPrayerLocation(location)) throw new Error('Koordinat lokasi tidak valid.');
  localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
}

export function clearPrayerLocation() {
  localStorage.removeItem(STORAGE_KEY);
}

export async function reverseGeocodePrayerLocation(location) {
  if (!isValidPrayerLocation(location)) throw new Error('Koordinat lokasi tidak valid.');
  const query = new URLSearchParams({
    format: 'jsonv2',
    lat: String(location.latitude),
    lon: String(location.longitude),
    zoom: '18',
    addressdetails: '1',
    'accept-language': 'id',
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  let result;
  try {
    const response = await fetch(`${REVERSE_GEOCODE_URL}?${query}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Layanan nama wilayah gagal (${response.status}).`);
    result = await response.json();
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Pencarian nama wilayah melewati batas waktu.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  const address = result?.address;
  if (!address || typeof address !== 'object') throw new Error('Nama wilayah tidak ditemukan untuk koordinat ini.');
  const parts = [];
  const normalizeAreaName = (value) => value.toLocaleLowerCase('id');
  const add = (value) => {
    if (typeof value !== 'string' || !value.trim()) return;
    const name = value.trim();
    const normalizedName = normalizeAreaName(name);
    if (parts.some((part) => normalizeAreaName(part) === normalizedName)) return;
    parts.push(name);
  };
  [
    address.village, address.hamlet, address.suburb, address.neighbourhood, address.quarter,
    address.city_district, address.subdistrict, address.district, address.municipality,
    address.city, address.town, address.county, address.state_district, address.state,
  ].forEach((value) => add(value));
  if (!parts.length) add(address.country);
  if (!parts.length) throw new Error('Nama wilayah administratif tidak tersedia untuk koordinat ini.');
  return parts.join(', ');
}

function datePartsInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    year: Number(value.year),
    month: Number(value.month),
    day: Number(value.day),
  };
}

function deviceTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

// Garis perbatasan Kalimantan Barat–Sarawak (perkiraan kasar, [bujur, lintang]).
const BORNEO_BORDER = [
  [109.64, 2.08], [109.62, 1.7], [109.8, 1.4], [110.2, 1.18], [110.36, 1.0], [110.8, 0.95],
  [111.3, 1.0], [111.84, 1.0], [112.2, 1.35], [112.6, 1.55], [113.0, 1.45], [113.6, 1.25], [114.1, 1.45],
];

// Jarak (dalam derajat) dari titik ke garis perbatasan; ±0,2° ≈ 22 km.
function nearBorneoBorder(latitude, longitude, limit = 0.2) {
  for (let i = 1; i < BORNEO_BORDER.length; i += 1) {
    const [x1, y1] = BORNEO_BORDER[i - 1];
    const [x2, y2] = BORNEO_BORDER[i];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((longitude - x1) * dx + (latitude - y1) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(longitude - (x1 + t * dx), latitude - (y1 + t * dy)) < limit) return true;
  }
  return false;
}

// tz-lookup memakai peta zona waktu yang disederhanakan, sehingga meleset di ujung wilayah Indonesia
// (mis. Sabang terbaca India, Jayapura terbaca Papua Nugini). Koreksi di bawah hanya berlaku bila
// hasilnya zona negara tetangga padahal koordinatnya di sisi Indonesia.
export function resolveTimeZone(latitude, longitude, device = deviceTimeZone()) {
  const zone = tzLookup(latitude, longitude);
  // Perbatasan Papua–Papua Nugini: garis 141° BT, kecuali tonjolan Sungai Fly (±6,3°–7,05° LS) yang masuk ke barat.
  if (zone === 'Pacific/Port_Moresby' && latitude < 0 && latitude > -9.5) {
    const border = latitude < -6.3 && latitude > -7.05 ? 140.85 : 141;
    if (longitude < border) return 'Asia/Jayapura';
  }
  // Pulau Weh, Pulau Rondo, dan pesisir Aceh; Kepulauan Nikobar (India) ada di barat 94,5° BT.
  if (zone === 'Asia/Kolkata' && longitude >= 94.5 && latitude < 6.5 && latitude > -6.5) return 'Asia/Jakarta';
  // Perbatasan Kalimantan Barat–Sarawak berkelok dan tz-lookup meleset beberapa kilometer ke dua arah.
  // Di jalur perbatasan itu, zona waktu perangkat (yang diatur jaringan seluler setempat) dipakai sebagai penentu.
  if (nearBorneoBorder(latitude, longitude) &&(zone === 'Asia/Kuching' || zone === 'Asia/Pontianak')) {
    if (device === 'Asia/Pontianak' || device === 'Asia/Jakarta') return 'Asia/Pontianak';
    if (device === 'Asia/Kuching' || device === 'Asia/Kuala_Lumpur') return 'Asia/Kuching';
  }
  return zone;
}

export function getPrayerSchedule(location, now = new Date()) {
  if (!isValidPrayerLocation(location)) throw new Error('Koordinat lokasi tidak valid.');
  const timeZone = resolveTimeZone(location.latitude, location.longitude);
  const { year, month, day } = datePartsInTimeZone(now, timeZone);
  const date = new Date(year, month - 1, day);
  const parameters = CalculationMethod.Singapore();
  parameters.madhab = Madhab.Shafi;
  parameters.rounding = Rounding.Up;
  parameters.adjustments.fajr = 2;
  parameters.adjustments.sunrise = -2;
  parameters.adjustments.dhuhr = 1;
  parameters.adjustments.asr = 2;
  parameters.adjustments.maghrib = 2;
  parameters.adjustments.isha = 2;

  const calculated = new PrayerTimes(
    new Coordinates(location.latitude, location.longitude),
    date,
    parameters,
  );
  const prayers = PRAYERS.map(([name, key]) => ({ name, key, time: calculated[key] }));
  if (prayers.some(({ time }) => !(time instanceof Date) || Number.isNaN(time.getTime()))) {
    throw new Error('Jadwal shalat tidak dapat dihitung untuk koordinat ini.');
  }

  return {
    date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    timeZone,
    imsak: new Date(calculated.fajr.getTime() - 10 * 60_000),
    sunrise: calculated.sunrise,
    prayers,
  };
}

export function formatPrayerTime(date, timeZone) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
}

export function formatPrayerDate(date, timeZone) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
