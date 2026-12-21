// Mutabaah Yaumiyah: catatan amalan harian untuk santri, asatidz, dan pengguna umum.
// Logika tanpa DOM agar bisa dites. Semua data hanya tersimpan di perangkat (localStorage),
// satu kunci "nurquran-mutabaah", sehingga ikut Cadangkan/Pulihkan dan Hapus semua data.
import { localDayString, shiftDay } from './daily.js';

export const MUTABAAH_KEY = 'nurquran-mutabaah';
const VERSION = 1;
const MAX_TEXT = 500;
const MAX_CUSTOM = 12;
// Catatan lebih tua dari ini dibuang agar penyimpanan tidak terus membesar (± 2 tahun).
const KEEP_DAYS = 740;

export const GROUPS = [
  { id: 'shalat', label: 'Ibadah shalat' },
  { id: 'quran', label: 'Al-Qur’an' },
  { id: 'sunnah', label: 'Dzikir, doa & amal sunnah' },
  { id: 'adab', label: 'Adab & akhlak' },
  { id: 'belajar', label: 'Belajar & aktivitas' },
  { id: 'tambahan', label: 'Amalan tambahan' },
];

// type: 'check' (dikerjakan/tidak), 'count' (0..max, mis. shalat fardhu 0–5 waktu),
// 'number' (jumlah bebas dengan satuan, mis. rakaat atau halaman).
// bonus: tidak mengurangi persentase bila tidak dikerjakan (mis. shaum sunnah tidak setiap hari).
export const ITEMS = [
  { id: 'fardhu-waktu', group: 'shalat', label: 'Shalat fardhu tepat waktu', type: 'count', max: 5, unit: 'waktu', target: 5 },
  { id: 'fardhu-jamaah', group: 'shalat', label: 'Shalat fardhu berjamaah', type: 'count', max: 5, unit: 'waktu', target: 5 },
  { id: 'rawatib', group: 'shalat', label: 'Shalat sunnah rawatib', type: 'number', max: 30, unit: 'rakaat', target: 10 },
  { id: 'tahajud', group: 'shalat', label: 'Qiyamul lail / tahajud', type: 'number', max: 30, unit: 'rakaat', target: 2 },
  { id: 'witir', group: 'shalat', label: 'Shalat witir', type: 'number', max: 13, unit: 'rakaat', target: 1 },
  { id: 'dhuha', group: 'shalat', label: 'Shalat dhuha', type: 'number', max: 12, unit: 'rakaat', target: 2 },
  { id: 'tilawah', group: 'quran', label: 'Tilawah (membaca Al-Qur’an)', type: 'number', max: 604, unit: 'halaman', target: 5, step: 1 },
  { id: 'murajaah', group: 'quran', label: 'Murajaah / ziyadah hafalan', type: 'number', max: 604, unit: 'halaman', target: 1, step: 1 },
  { id: 'dzikir-pagi', group: 'sunnah', label: 'Dzikir pagi (Al-Ma’tsurat)', type: 'check' },
  { id: 'dzikir-petang', group: 'sunnah', label: 'Dzikir petang (Al-Ma’tsurat)', type: 'check' },
  { id: 'shaum', group: 'sunnah', label: 'Shaum sunnah', type: 'check', bonus: true },
  { id: 'infak', group: 'sunnah', label: 'Infak / sedekah', type: 'check' },
  { id: 'birrul-walidain', group: 'adab', label: 'Berbakti kepada orang tua', type: 'check' },
  { id: 'bantu-rumah', group: 'adab', label: 'Membantu pekerjaan rumah', type: 'check' },
  { id: 'jaga-lisan', group: 'adab', label: 'Menjaga lisan dan sikap', type: 'check' },
  { id: 'kajian', group: 'belajar', label: 'Membaca buku / kajian islami', type: 'check' },
  { id: 'olahraga', group: 'belajar', label: 'Olahraga', type: 'check' },
];

const ITEM_BY_ID = new Map(ITEMS.map((item) => [item.id, item]));

// Peran hanya menentukan susunan awal dan sebutan pada lembar cetak; semuanya bisa diubah di Atur.
export const ROLES = {
  santri: {
    label: 'Santri', nameLabel: 'Nama santri', groupLabel: 'Kelas / hujroh', mentorLabel: 'Musyrif/ah', institutionLabel: 'Asal pesantren',
    off: [], paraf: true, parafLabel: 'Orang tua / wali',
  },
  asatidz: {
    label: 'Asatidz', nameLabel: 'Nama', groupLabel: 'Halaqah / unit', mentorLabel: 'Pembina', institutionLabel: 'Pesantren / lembaga',
    off: ['bantu-rumah'], paraf: false, parafLabel: 'Pembina',
  },
  umum: {
    label: 'Umum', nameLabel: 'Nama', groupLabel: 'Kelompok', mentorLabel: 'Pembimbing', institutionLabel: 'Lembaga / komunitas',
    off: ['bantu-rumah'], paraf: false, parafLabel: 'Pendamping',
  },
};

export const CUSTOM_TYPES = [['check', 'Centang'], ['number', 'Jumlah']];

const isDay = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const text = (value, max = MAX_TEXT) => (typeof value === 'string' ? value.slice(0, max) : '');
const clampInt = (value, min, max) => {
  const number = Math.round(Number(value));
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : min;
};

export function defaultState() {
  return {
    v: VERSION,
    role: null,
    profile: { name: '', group: '', mentor: '', institution: '' },
    off: [],
    targets: {},
    custom: [],
    paraf: { enabled: false, label: ROLES.umum.parafLabel, signer: '' },
    remind: true,
    days: {},
    weeks: {},
  };
}

function normalizeCustom(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const result = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const id = typeof raw.id === 'string' && /^c-[a-z0-9]{1,16}$/.test(raw.id) ? raw.id : null;
    const label = text(raw.label, 60).trim();
    if (!id || !label || seen.has(id)) continue;
    seen.add(id);
    const type = raw.type === 'number' ? 'number' : 'check';
    const item = { id, group: 'tambahan', label, type, custom: true };
    if (type === 'number') {
      item.unit = text(raw.unit, 16).trim() || 'kali';
      item.max = 999;
      item.target = clampInt(raw.target ?? 1, 1, 999);
    }
    result.push(item);
    if (result.length >= MAX_CUSTOM) break;
  }
  return result;
}

// Membaca data dari penyimpanan apa pun bentuknya: data rusak atau asing diganti nilai bawaan.
export function normalizeState(raw) {
  const state = defaultState();
  if (!raw || typeof raw !== 'object') return state;
  state.role = Object.hasOwn(ROLES, raw.role) ? raw.role : null;
  const profile = raw.profile && typeof raw.profile === 'object' ? raw.profile : {};
  for (const key of Object.keys(state.profile)) state.profile[key] = text(profile[key], 80);
  state.custom = normalizeCustom(raw.custom);
  state.remind = raw.remind !== false;
  const known = new Set([...ITEMS.map((item) => item.id), ...state.custom.map((item) => item.id)]);
  state.off = Array.isArray(raw.off) ? [...new Set(raw.off.filter((id) => known.has(id)))] : [];
  if (raw.targets && typeof raw.targets === 'object') {
    for (const [id, value] of Object.entries(raw.targets)) {
      const item = ITEM_BY_ID.get(id);
      if (item && item.type !== 'check') state.targets[id] = clampInt(value, 1, item.max);
    }
  }
  const paraf = raw.paraf && typeof raw.paraf === 'object' ? raw.paraf : {};
  state.paraf = {
    enabled: Boolean(paraf.enabled),
    label: text(paraf.label, 40).trim() || ROLES[state.role ?? 'umum'].parafLabel,
    signer: text(paraf.signer, 40),
  };
  if (raw.days && typeof raw.days === 'object') {
    for (const [day, entry] of Object.entries(raw.days)) {
      if (!isDay(day) || !entry || typeof entry !== 'object') continue;
      const values = {};
      if (entry.v && typeof entry.v === 'object') {
        for (const [id, value] of Object.entries(entry.v)) {
          const item = itemById(state, id);
          if (!item) continue;
          const clean = cleanValue(item, value);
          if (clean) values[id] = clean;
        }
      }
      const clean = { v: values };
      if (Number.isFinite(entry.at)) clean.at = entry.at;
      if (entry.p && typeof entry.p === 'object' && Number.isFinite(entry.p.at)) clean.p = { by: text(entry.p.by, 40), at: entry.p.at };
      if (Object.keys(values).length || clean.p) state.days[day] = clean;
    }
  }
  if (raw.weeks && typeof raw.weeks === 'object') {
    for (const [day, entry] of Object.entries(raw.weeks)) {
      if (!isDay(day) || !entry || typeof entry !== 'object') continue;
      const week = { best: text(entry.best), improve: text(entry.improve), next: text(entry.next) };
      if (week.best || week.improve || week.next) state.weeks[day] = week;
    }
  }
  return state;
}

export function loadState(storage = globalThis.localStorage) {
  try { return normalizeState(JSON.parse(storage.getItem(MUTABAAH_KEY))); } catch { return defaultState(); }
}

export function saveState(state, storage = globalThis.localStorage, today = localDayString(new Date())) {
  const oldest = shiftDay(today, -KEEP_DAYS);
  for (const day of Object.keys(state.days)) if (day < oldest) delete state.days[day];
  for (const day of Object.keys(state.weeks)) if (day < oldest) delete state.weeks[day];
  storage.setItem(MUTABAAH_KEY, JSON.stringify(state));
}

export function itemById(state, id) {
  return ITEM_BY_ID.get(id) ?? state.custom.find((item) => item.id === id) ?? null;
}

export function targetOf(state, item) {
  if (item.type === 'check') return 1;
  if (item.type === 'count') return state.targets[item.id] ?? item.target;
  return state.targets[item.id] ?? item.target;
}

// Amalan yang aktif, lengkap dengan target yang berlaku, dikelompokkan sesuai urutan GROUPS.
export function activeItems(state) {
  const off = new Set(state.off);
  return [...ITEMS, ...state.custom].filter((item) => !off.has(item.id)).map((item) => ({ ...item, target: targetOf(state, item) }));
}

export function groupedItems(state) {
  const items = activeItems(state);
  return GROUPS.map((group) => ({ ...group, items: items.filter((item) => item.group === group.id) })).filter((group) => group.items.length);
}

function cleanValue(item, value) {
  if (item.type === 'check') return value === true || value === 1 ? 1 : 0;
  const max = item.type === 'count' ? item.max : (item.max ?? 999);
  return clampInt(value, 0, max);
}

export function applyRole(state, role) {
  if (!Object.hasOwn(ROLES, role)) return state;
  const preset = ROLES[role];
  const custom = state.custom.map((item) => item.id);
  return {
    ...state,
    role,
    off: [...preset.off.filter((id) => ITEM_BY_ID.has(id)), ...state.off.filter((id) => custom.includes(id))],
    paraf: { ...state.paraf, enabled: preset.paraf, label: preset.parafLabel },
  };
}

export function dayEntry(state, day) {
  return state.days[day] ?? { v: {} };
}

export function valueOf(state, day, id) {
  return state.days[day]?.v?.[id] ?? 0;
}

// Mengubah nilai satu amalan pada satu hari. Mengembalikan state baru.
export function setValue(state, day, id, value, now = Date.now()) {
  const item = itemById(state, id);
  if (!item || !isDay(day)) return state;
  const clean = cleanValue(item, value);
  const entry = { ...dayEntry(state, day), v: { ...dayEntry(state, day).v } };
  if (clean) entry.v[id] = clean;
  else delete entry.v[id];
  entry.at = now;
  const days = { ...state.days };
  if (Object.keys(entry.v).length || entry.p) days[day] = entry;
  else delete days[day];
  return { ...state, days };
}

export function setParaf(state, day, by, now = Date.now()) {
  if (!isDay(day)) return state;
  const signer = text(by, 40).trim();
  const entry = { ...dayEntry(state, day), p: { by: signer, at: now } };
  return { ...state, days: { ...state.days, [day]: entry }, paraf: { ...state.paraf, signer } };
}

export function clearParaf(state, day) {
  const entry = { ...dayEntry(state, day) };
  delete entry.p;
  const days = { ...state.days };
  if (Object.keys(entry.v ?? {}).length) days[day] = entry;
  else delete days[day];
  return { ...state, days };
}

// Isian diubah setelah diparaf: ditandai agar pemeriksa tahu.
export function changedAfterParaf(state, day) {
  const entry = state.days[day];
  return Boolean(entry?.p && entry.at && entry.at > entry.p.at);
}

// Persentase ketercapaian satu hari: rata-rata dari setiap amalan aktif (nilai ÷ target, maks 1).
// Amalan bonus hanya dihitung bila dikerjakan.
export function dayScore(state, day, items = activeItems(state)) {
  let earned = 0;
  let total = 0;
  let done = 0;
  let counted = 0;
  for (const item of items) {
    const value = valueOf(state, day, item.id);
    if (item.bonus && !value) continue;
    counted += 1;
    const ratio = Math.min(1, value / item.target);
    earned += ratio;
    total += 1;
    if (ratio >= 1) done += 1;
  }
  const filled = items.some((item) => valueOf(state, day, item.id) > 0);
  return { done, total: counted, percent: total ? Math.round((earned / total) * 100) : 0, filled };
}

export function weekStart(day) {
  const [year, month, date] = day.split('-').map(Number);
  const weekday = new Date(year, month - 1, date).getDay(); // 0 = Ahad
  return shiftDay(day, weekday === 0 ? -6 : 1 - weekday);
}

export function daysBetween(start, end, limit = 400) {
  const days = [];
  if (!isDay(start) || !isDay(end) || start > end) return days;
  for (let day = start; day <= end && days.length < limit; day = shiftDay(day, 1)) days.push(day);
  return days;
}

// Hari berturut-turut yang terisi, sampai hari ini (atau kemarin bila hari ini belum diisi).
export function streak(state, today, items = activeItems(state)) {
  let day = dayScore(state, today, items).filled ? today : shiftDay(today, -1);
  let count = 0;
  while (count < 3660 && dayScore(state, day, items).filled) {
    count += 1;
    day = shiftDay(day, -1);
  }
  return count;
}

// Rekap satu rentang tanggal: per hari dan per amalan.
export function summarize(state, start, end, today = end) {
  const items = activeItems(state);
  const days = daysBetween(start, end).map((day) => ({ day, future: day > today, ...dayScore(state, day, items) }));
  const past = days.filter((entry) => !entry.future);
  const filledDays = past.filter((entry) => entry.filled).length;
  const average = past.length ? Math.round(past.reduce((sum, entry) => sum + entry.percent, 0) / past.length) : 0;
  const perItem = items.map((item) => {
    let sum = 0;
    let reached = 0;
    let doneDays = 0;
    for (const { day } of past) {
      const value = valueOf(state, day, item.id);
      sum += value;
      if (value) doneDays += 1;
      if (value >= item.target) reached += 1;
    }
    return { ...item, sum, doneDays, reached, percent: past.length ? Math.round((reached / past.length) * 100) : 0 };
  });
  const paraf = past.filter(({ day }) => state.days[day]?.p).length;
  return { start, end, days, dayCount: past.length, filledDays, average, perItem, paraf };
}

export function formatDayShort(day) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

export function formatDayLong(day) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(year, month - 1, date).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function weekdayShort(day) {
  const [year, month, date] = day.split('-').map(Number);
  return ['Ahd', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][new Date(year, month - 1, date).getDay()];
}

export function rangeLabel(start, end) {
  return start === end ? formatDayShort(start) : `${formatDayShort(start)} – ${formatDayShort(end)}`;
}

export function itemValueText(item, value) {
  if (item.type === 'check') return value ? 'dikerjakan' : 'belum';
  return `${value} ${item.unit}`;
}

// Ringkasan teks untuk dikirim ke musyrif/pembimbing lewat WhatsApp.
export function shareText(state, summary) {
  const role = ROLES[state.role ?? 'umum'];
  const lines = ['*Mutabaah Yaumiyah*'];
  if (state.profile.name) lines.push(`${role.nameLabel}: ${state.profile.name}`);
  if (state.profile.group) lines.push(`${role.groupLabel}: ${state.profile.group}`);
  if (state.profile.institution) lines.push(`${role.institutionLabel}: ${state.profile.institution}`);
  if (state.profile.mentor) lines.push(`${role.mentorLabel}: ${state.profile.mentor}`);
  lines.push(`Periode: ${rangeLabel(summary.start, summary.end)} (${summary.dayCount} hari)`);
  lines.push(`Ketercapaian rata-rata: ${summary.average}% · hari terisi ${summary.filledDays}/${summary.dayCount}`);
  if (state.paraf.enabled) lines.push(`Diparaf ${state.paraf.label.toLowerCase()}: ${summary.paraf}/${summary.dayCount} hari`);
  lines.push('');
  for (const item of summary.perItem) {
    if (item.type === 'check') lines.push(`• ${item.label}: ${item.doneDays}/${summary.dayCount} hari`);
    else lines.push(`• ${item.label}: ${item.sum} ${item.unit} (target tercapai ${item.reached}/${summary.dayCount} hari)`);
  }
  lines.push('', 'Dicatat dengan Alsyams Qur’an');
  return lines.join('\n');
}

// Isian identitas (semuanya tidak wajib) dengan sebutan sesuai peran, untuk kop cetak dan ringkasan.
export function profileFields(state) {
  const role = ROLES[state.role ?? 'umum'];
  return [
    { key: 'name', label: role.nameLabel, placeholder: 'Nama lengkap' },
    { key: 'group', label: role.groupLabel, placeholder: state.role === 'santri' ? 'Mis. 7A / Hujroh Al-Fatih' : 'Opsional' },
    { key: 'institution', label: role.institutionLabel, placeholder: state.role === 'santri' ? 'Mis. Pesantren Peradaban' : 'Opsional' },
    { key: 'mentor', label: role.mentorLabel, placeholder: 'Opsional' },
  ];
}

export function profileLine(state) {
  const { name, group, institution } = state.profile;
  return [name, group, institution].map((value) => value.trim()).filter(Boolean).join(' · ');
}

export function addCustomItem(state, { label, type = 'check', unit = '', target = 1 }) {
  const clean = text(label, 60).trim();
  if (!clean || state.custom.length >= MAX_CUSTOM) return state;
  const id = `c-${Date.now().toString(36).slice(-8)}${Math.floor(Math.random() * 1296).toString(36)}`;
  const custom = normalizeCustom([...state.custom, { id, label: clean, type, unit, target }]);
  return { ...state, custom };
}

export function removeCustomItem(state, id) {
  const days = {};
  for (const [day, entry] of Object.entries(state.days)) {
    const v = { ...entry.v };
    delete v[id];
    if (Object.keys(v).length || entry.p) days[day] = { ...entry, v };
  }
  return { ...state, custom: state.custom.filter((item) => item.id !== id), off: state.off.filter((value) => value !== id), days };
}

export function setItemEnabled(state, id, enabled) {
  if (!itemById(state, id)) return state;
  const off = new Set(state.off);
  if (enabled) off.delete(id); else off.add(id);
  return { ...state, off: [...off] };
}

export function setTarget(state, id, value) {
  const item = itemById(state, id);
  if (!item || item.type === 'check') return state;
  if (item.custom) {
    return { ...state, custom: state.custom.map((entry) => (entry.id === id ? { ...entry, target: clampInt(value, 1, 999) } : entry)) };
  }
  return { ...state, targets: { ...state.targets, [id]: clampInt(value, 1, item.max) } };
}

export function setWeekNote(state, day, field, value) {
  if (!['best', 'improve', 'next'].includes(field)) return state;
  const start = weekStart(day);
  const week = { best: '', improve: '', next: '', ...state.weeks[start], [field]: text(value) };
  const weeks = { ...state.weeks };
  if (week.best || week.improve || week.next) weeks[start] = week;
  else delete weeks[start];
  return { ...state, weeks };
}

// Pengingat (kartu di beranda dan tanda di ikon aplikasi): hanya untuk yang sudah mulai memakai
// mutabaah, pengingatnya tidak dimatikan, dan hari ini belum ada isian sama sekali.
export function needsReminder(state, today) {
  return Boolean(state.role && state.remind && !dayScore(state, today).filled);
}

// Notifikasi pengingat (pilihan per perangkat, butuh izin notifikasi). Seperti pengingat shalat, hanya
// berjalan selama aplikasi terbuka atau masih hidup di latar; tanpa server dan tanpa push.
export const MUTABAAH_NOTIFY_KEY = 'nurquran-mutabaah-notify';
export const MUTABAAH_NOTIFIED_KEY = 'nurquran-mutabaah-notified';
export const NOTIFY_HOUR = 20;

// Jam 20.00 berikutnya: hari ini bila belum lewat, selain itu besok.
export function nextNotifyTime(now) {
  const at = new Date(now);
  at.setHours(NOTIFY_HOUR, 0, 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return at;
}

// Sudah jam 20.00 atau lebih, hari ini belum diisi, dan hari ini belum pernah diberi notifikasi.
// Aplikasi yang baru dibuka (atau bangun dari latar) sesudah jam 20.00 pun langsung memberi notifikasi.
export function shouldNotify(state, now, lastNotifiedDay) {
  const day = localDayString(now);
  return now.getHours() >= NOTIFY_HOUR && lastNotifiedDay !== day && needsReminder(state, day);
}

// Ringkasan singkat untuk daftar data di Pengaturan → Data & privasi.
export function mutabaahDataLine(raw) {
  let parsed = null;
  try { parsed = JSON.parse(raw); } catch { return null; }
  const state = normalizeState(parsed);
  const days = Object.values(state.days).filter((entry) => Object.keys(entry.v).length).length;
  if (!days && !state.role) return null;
  return days ? `Mutabaah yaumiyah: ${days} hari tercatat` : 'Pengaturan mutabaah yaumiyah';
}
