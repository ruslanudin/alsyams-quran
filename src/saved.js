// Ayat tersimpan: setiap ayat boleh masuk beberapa koleksi dan punya satu catatan pribadi.
// Semua data tersimpan di perangkat (localStorage), tanpa akun.

const KEY = 'nurquran-saved';
export const DEFAULT_COLLECTION = 'favorit';

function emptyState() {
  return { collections: [{ id: DEFAULT_COLLECTION, name: 'Favorit' }], items: [] };
}

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    if (!data || !Array.isArray(data.collections) || !Array.isArray(data.items)) return emptyState();
    if (!data.collections.some((item) => item.id === DEFAULT_COLLECTION)) data.collections.unshift({ id: DEFAULT_COLLECTION, name: 'Favorit' });
    return data;
  } catch {
    return emptyState();
  }
}

function write(data) {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export const ayahKey = (surah, ayah) => `${surah}:${ayah}`;

export function savedState() {
  return read();
}

export function getSavedItem(surah, ayah) {
  return read().items.find((item) => item.key === ayahKey(surah, ayah)) ?? null;
}

export function isSaved(surah, ayah) {
  return Boolean(getSavedItem(surah, ayah));
}

export function savedCount() {
  return read().items.length;
}

// Menyimpan atau memperbarui ayat. Tanpa koleksi sama sekali berarti dihapus.
export function saveItem({ surah, ayah, collections, note = '' }) {
  const data = read();
  const key = ayahKey(surah, ayah);
  const valid = collections.filter((id) => data.collections.some((item) => item.id === id));
  const existing = data.items.find((item) => item.key === key);
  if (!valid.length) {
    data.items = data.items.filter((item) => item.key !== key);
  } else if (existing) {
    existing.collections = valid;
    existing.note = note.trim();
    existing.updated = Date.now();
  } else {
    data.items.unshift({ key, surah, ayah, collections: valid, note: note.trim(), at: Date.now() });
  }
  write(data);
  return Boolean(valid.length);
}

export function removeItem(surah, ayah) {
  const data = read();
  data.items = data.items.filter((item) => item.key !== ayahKey(surah, ayah));
  write(data);
}

export function addCollection(name) {
  const clean = name.trim().slice(0, 40);
  if (!clean) return null;
  const data = read();
  const same = data.collections.find((item) => item.name.toLocaleLowerCase('id') === clean.toLocaleLowerCase('id'));
  if (same) return same.id;
  // Waktu + angka acak, dan dipastikan belum dipakai: dua koleksi yang dibuat pada milidetik yang sama tetap berbeda.
  let id;
  do {
    id = `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  } while (data.collections.some((item) => item.id === id));
  data.collections.push({ id, name: clean });
  write(data);
  return id;
}

export function renameCollection(id, name) {
  const clean = name.trim().slice(0, 40);
  const data = read();
  const target = data.collections.find((item) => item.id === id);
  if (!clean || !target) return;
  target.name = clean;
  write(data);
}

// Menghapus koleksi; ayat yang tidak lagi berada di koleksi mana pun ikut terhapus.
export function deleteCollection(id) {
  if (id === DEFAULT_COLLECTION) return;
  const data = read();
  data.collections = data.collections.filter((item) => item.id !== id);
  data.items = data.items
    .map((item) => ({ ...item, collections: item.collections.filter((collection) => collection !== id) }))
    .filter((item) => item.collections.length);
  write(data);
}
