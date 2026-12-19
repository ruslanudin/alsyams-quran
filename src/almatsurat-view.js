// Tab Al-Ma'tsurat dan mode fokus dzikir. Dimuat terpisah saat tabnya dibuka, agar tidak ikut
// memperlambat tampilan pertama beranda dan halaman surah.
import { almatsuratDayFor, almatsuratPeriodAt, almatsuratStreakFrom, defaultAlmatsuratBoundaries, localDayString, setAlmatsuratHistory, shiftDay } from './daily.js';
import { icon } from './icons.js';
import {
  ALMATSURAT_DISPLAY_FIELDS, ALMATSURAT_DISPLAY_LABELS, API_EN, API_ID, BASMALAH_TEXT, closeDialog,
  closeOnBackdrop, escapeHtml, getJson, loadPrayerModule, openDialog, prayerModule,
  preferences, readJson, savePreferences, showToast, textSizeControlsMarkup, textSizeValueText,
  toArabicNumerals,
} from './main.js';

const initialAlmatsuratParams = new URLSearchParams(location.search);
let almatsuratVersion = initialAlmatsuratParams.get('versi') === 'kubra' ? 'kubra' : 'sughra';
// Waktu dzikir dipilih otomatis (Pagi: Subuh–sebelum Ashar, Petang: Ashar–sebelum Subuh) sampai
// pengguna memilih sendiri atau membuka tautan yang menyebut waktunya.
let almatsuratBoundaryCache = null; // dipakai almatsuratBoundaries(); dideklarasikan sebelum baris di bawah
// Data bacaan, terisi oleh loadAlmatsuratData() saat tab Al-Ma'tsurat dibuka.
let ALMATSURAT_DHIKR = {};
let ALMATSURAT_ORDER = {};
let ALMATSURAT_QURAN = {};
let almatsuratLoaded = false;
let almatsuratDataPromise = null;
let almatsuratPeriodChosen = ['pagi', 'petang'].includes(initialAlmatsuratParams.get('waktu'));
let almatsuratPeriod = almatsuratPeriodChosen ? initialAlmatsuratParams.get('waktu') : autoAlmatsuratPeriod();
let almatsuratRenderToken = 0;
// Mode fokus dzikir: satu bacaan per layar.
const dhikrFocus = { open: false, index: 0, renderedId: null, renderedLoading: false, renderedCard: null, finished: false, advanceTimer: 0, wakeLock: null };
const almatsuratChapterCache = new Map();
const almatsuratEnglishChapterCache = new Map();
// Bacaan Al-Ma'tsurat hanya dipakai di tab Al-Ma'tsurat: dimuat saat tab dibuka, bersama modul jadwal
// shalat agar batas pagi/petang dan tanggal riwayat dihitung dari waktu Subuh/Ashar yang sebenarnya.
function loadAlmatsuratData() {
  almatsuratDataPromise ??= Promise.all([
    import('./almatsurat-data.js'),
    loadPrayerModule().catch(() => { /* pakai perkiraan jam */ }),
  ]).then(([data]) => {
    ({ ALMATSURAT_DHIKR, ALMATSURAT_ORDER, ALMATSURAT_QURAN } = data);
    almatsuratLoaded = true;
  }).catch((error) => { almatsuratDataPromise = null; throw error; });
  return almatsuratDataPromise;
}

// Batas Subuh dan Ashar hari ini: dari jadwal shalat bila lokasi sudah diatur, selain itu perkiraan jam.
function almatsuratBoundaries(now = new Date()) {
  const location = prayerModule?.loadPrayerLocation() ?? null;
  const cacheKey = `${localDayString(now)}|${prayerModule ? 'jadwal' : 'perkiraan'}|${location ? `${location.latitude},${location.longitude}` : ''}`;
  if (almatsuratBoundaryCache?.key === cacheKey) return almatsuratBoundaryCache.value;
  let value = null;
  if (location) {
    try {
      const schedule = prayerModule.getPrayerSchedule(location, now);
      const time = (key) => schedule.prayers.find((prayer) => prayer.key === key)?.time;
      if (time('fajr') && time('asr')) value = { fajr: time('fajr'), asr: time('asr') };
    } catch { /* pakai perkiraan jam */ }
  }
  value ??= defaultAlmatsuratBoundaries(now);
  almatsuratBoundaryCache = { key: cacheKey, value };
  return value;
}

function autoAlmatsuratPeriod(now = new Date()) {
  return almatsuratPeriodAt(now, almatsuratBoundaries(now));
}

function almatsuratDay(now = new Date()) {
  return almatsuratDayFor(now, almatsuratPeriod, almatsuratBoundaries(now).fajr);
}

function almatsuratStorageKey() {
  return `nurquran-almatsurat-${almatsuratDay()}-${almatsuratVersion}-${almatsuratPeriod}`;
}

function almatsuratProgress() {
  const progress = readJson(almatsuratStorageKey(), {});
  return progress && typeof progress === 'object' && !Array.isArray(progress) ? progress : {};
}

function almatsuratTarget(id) {
  return Number((ALMATSURAT_QURAN[id] ?? ALMATSURAT_DHIKR[id])?.count) || 1;
}

function almatsuratCount(progress, id) {
  return Math.min(almatsuratTarget(id), Math.max(0, Number(progress[id]) || 0));
}

function almatsuratPeriodLabel() {
  return `${almatsuratPeriod === 'pagi' ? 'Pagi' : 'Petang'} · ${almatsuratVersion === 'sughra' ? 'Sugra' : 'Kubra'}`;
}

/* ---------- Riwayat dzikir: hari-hari yang selesai, untuk rekap berturut-turut ---------- */
// Bentuk: { "2026-12-12": { pagi: ["sughra"], petang: ["kubra"] } }
const ALMATSURAT_HISTORY_KEY = 'nurquran-almatsurat-history';
const ALMATSURAT_DAY_KEY = /^nurquran-almatsurat-(\d{4}-\d{2}-\d{2})-(sughra|kubra)-(pagi|petang)$/;

function almatsuratHistory() {
  const history = readJson(ALMATSURAT_HISTORY_KEY, {});
  return history && typeof history === 'object' && !Array.isArray(history) ? history : {};
}

function almatsuratStreak(period) {
  return almatsuratStreakFrom(almatsuratHistory(), period, almatsuratDay());
}

// Sekali saat dibuka: isi riwayat dari hitungan harian lama, lalu hapus hitungan lebih dari 7 hari
// agar data tidak menumpuk di perangkat.
let almatsuratHousekeepingDone = false;
function almatsuratHousekeeping() {
  if (almatsuratHousekeepingDone) return;
  almatsuratHousekeepingDone = true;
  try {
    const history = almatsuratHistory();
    const oldest = shiftDay(localDayString(new Date()), -7);
    const keys = [];
    for (let i = 0; i < localStorage.length; i += 1) keys.push(localStorage.key(i));
    keys.forEach((key) => {
      const match = key && ALMATSURAT_DAY_KEY.exec(key);
      if (!match) return;
      const [, day, version, period] = match;
      const progress = readJson(key, {});
      const order = almatsuratOrderFor(version, period);
      if (order.length && order.every((id) => almatsuratCount(progress, id) >= almatsuratTarget(id))) {
        setAlmatsuratHistory(history, day, period, version, true);
      }
      if (day < oldest) localStorage.removeItem(key);
    });
    const keepFrom = shiftDay(localDayString(new Date()), -400);
    Object.keys(history).forEach((day) => { if (day < keepFrom) delete history[day]; });
    localStorage.setItem(ALMATSURAT_HISTORY_KEY, JSON.stringify(history));
  } catch { /* penyimpanan penuh atau diblokir: lewati */ }
}

function updateAlmatsuratCounters() {
  const progress = almatsuratProgress();
  document.querySelectorAll('.dhikr-counter').forEach((button) => {
    const id = button.dataset.almatsuratCount;
    const target = Number(button.dataset.countTarget);
    const count = Math.min(target, Math.max(0, Number(progress[id]) || 0));
    const complete = count >= target;
    // Nama tombol diawali teks yang terlihat ("2 dari 3"), lalu nama bacaannya untuk pembaca layar.
    const name = `<span class="sr-only">, ${escapeHtml(button.dataset.countName)}</span>`;
    button.innerHTML = complete
      ? `${icon('check')}<span class="sr-only">Selesai, ${target} dari ${target}</span>${name}`
      : `<b>${count}</b> <small>dari ${target}</small>${name}`;
    button.style.setProperty('--p', String(Math.round((count / target) * 100)));
    button.disabled = complete;
    button.classList.toggle('complete', complete);
    const card = button.closest('.almatsurat-card');
    card?.classList.toggle('is-done', complete);
    const undo = card?.querySelector('[data-almatsurat-undo]');
    if (undo) undo.hidden = count === 0;
  });
  // Progres keseluruhan dihitung dari susunan bacaan, bukan dari kartu, karena kartu ayat dimuat menyusul.
  const panel = document.querySelector('#almatsurat-progress');
  if (!panel) return;
  const order = almatsuratOrder();
  const done = order.filter((id) => almatsuratCount(progress, id) >= almatsuratTarget(id)).length;
  const allDone = done === order.length;
  try {
    const history = almatsuratHistory();
    setAlmatsuratHistory(history, almatsuratDay(), almatsuratPeriod, almatsuratVersion, allDone);
    localStorage.setItem(ALMATSURAT_HISTORY_KEY, JSON.stringify(history));
  } catch { /* riwayat bersifat pelengkap */ }
  panel.querySelector('[data-almatsurat-done]').textContent = allDone
    ? 'Alhamdulillah, semua bacaan selesai'
    : `${done} dari ${order.length} bacaan selesai`;
  panel.querySelector('[data-almatsurat-session]').textContent = almatsuratPeriodLabel();
  panel.querySelector('i').style.width = `${(done / order.length) * 100}%`;
  panel.classList.toggle('is-complete', allDone);
  const { streak, lastWeek } = almatsuratStreak(almatsuratPeriod);
  const periodName = almatsuratPeriod === 'pagi' ? 'pagi' : 'petang';
  panel.querySelector('[data-almatsurat-streak]').innerHTML = streak
    ? `${icon('flame')}<span>${streak} hari berturut-turut dzikir ${periodName} · ${lastWeek} dari 7 hari terakhir</span>`
    : `<span>${lastWeek ? `${lastWeek} dari 7 hari terakhir` : `Mulai rutin dzikir ${periodName} hari ini`}</span>`;
  const focusButton = panel.querySelector('[data-focus-open]');
  if (focusButton) focusButton.lastChild.textContent = done && !allDone ? 'Lanjutkan fokus' : 'Mode fokus';
  if (dhikrFocus.open) renderDhikrFocus();
}

function almatsuratCounterMarkup(entry) {
  return `<button type="button" class="dhikr-counter" data-almatsurat-count="${entry.id}" data-count-target="${entry.count}" data-count-name="${escapeHtml(entry.title)}"><b>0</b> <small>dari ${entry.count}</small><span class="sr-only">, ${escapeHtml(entry.title)}</span></button>`;
}

function almatsuratCardMarkup(entry, index, content) {
  return `<article class="almatsurat-card" data-dhikr-card="${entry.id}">
    <header class="almatsurat-card-head"><span class="dhikr-number">${index + 1}</span><div><h3>${escapeHtml(entry.title)}</h3><span>${escapeHtml(content.subtitle ?? 'Dzikir pagi dan petang')}</span></div><span class="dhikr-repeat">${entry.count}×</span></header>
    <p class="dhikr-arabic" lang="ar" dir="rtl">${content.arabic}</p>
    <p class="dhikr-latin">${escapeHtml(content.latin)}</p>
    <p class="dhikr-meaning">${escapeHtml(content.meaning)}</p>
    <p class="dhikr-english" lang="en">${escapeHtml(content.english)}</p>
    ${content.note ? `<p class="dhikr-note">${escapeHtml(content.note)}</p>` : ''}
    <footer class="almatsurat-card-foot"><span>${escapeHtml(entry.reference ?? content.reference ?? 'Teks Al-Qur’an · EQuran.id')}</span><div class="dhikr-count-group"><button type="button" class="dhikr-undo" data-almatsurat-undo="${entry.id}" aria-label="Kurangi satu hitungan ${escapeHtml(entry.title)}" title="Kurangi satu hitungan" hidden>−1</button>${almatsuratCounterMarkup(entry)}</div></footer>
  </article>`;
}

// Satu-satunya tempat hitungan diubah (kartu dan mode fokus). Mengembalikan hitungan baru, atau null bila gagal disimpan.
function changeAlmatsuratCount(id, delta) {
  const progress = almatsuratProgress();
  const target = almatsuratTarget(id);
  const before = almatsuratCount(progress, id);
  const count = Math.min(target, Math.max(0, before + delta));
  if (count === before) return count;
  progress[id] = count;
  try {
    localStorage.setItem(almatsuratStorageKey(), JSON.stringify(progress));
  } catch {
    showToast('Hitungan tidak dapat disimpan di perangkat ini');
    return null;
  }
  if (delta > 0) navigator.vibrate?.(count >= target ? [30, 60, 30] : 10);
  updateAlmatsuratCounters();
  return count;
}

function firstUnfinishedAlmatsurat(fromIndex = 0) {
  const progress = almatsuratProgress();
  const order = almatsuratOrder();
  for (let step = 0; step < order.length; step += 1) {
    const index = (fromIndex + step) % order.length;
    if (almatsuratCount(progress, order[index]) < almatsuratTarget(order[index])) return index;
  }
  return -1;
}

// Gulir ke kartu tanpa tertutup bilah progres yang menempel di atas.
function scrollToAlmatsuratCard(id, smooth = true) {
  const card = document.querySelector(`#almatsurat-list [data-dhikr-card="${id}"]`);
  if (!card) return;
  const panel = document.querySelector('#almatsurat-progress');
  const offset = (panel ? panel.getBoundingClientRect().height : 0) + 90;
  window.scrollTo({ top: card.getBoundingClientRect().top + window.scrollY - offset, behavior: smooth ? 'smooth' : 'auto' });
}

function almatsuratQuranEntry(id) {
  return { id, ...ALMATSURAT_QURAN[id] };
}

function almatsuratQuranPlaceholder(entry, index) {
  return `<article class="almatsurat-card" data-dhikr-card="${entry.id}" aria-busy="true">
    <header class="almatsurat-card-head"><span class="dhikr-number">${index + 1}</span><div><h3>${escapeHtml(entry.title)}</h3><span>QS. ${escapeHtml(entry.title)} ${entry.start}–${entry.end}</span></div><span class="dhikr-repeat">${entry.count}×</span></header>
    <p class="almatsurat-loading"><span class="spinner" aria-hidden="true"></span>Memuat teks Al-Qur’an…</p>
  </article>`;
}

async function loadAlmatsuratChapter(surahNumber) {
  if (!almatsuratChapterCache.has(surahNumber)) {
    const request = getJson(`${API_ID}/surat/${surahNumber}`)
      .then((result) => {
        if (!Array.isArray(result?.data?.ayat)) throw new Error('Format data surah tidak sesuai.');
        return result.data.ayat;
      })
      .catch((error) => {
        almatsuratChapterCache.delete(surahNumber);
        throw error;
      });
    almatsuratChapterCache.set(surahNumber, request);
  }
  return almatsuratChapterCache.get(surahNumber);
}

async function loadAlmatsuratEnglishChapter(surahNumber) {
  if (!almatsuratEnglishChapterCache.has(surahNumber)) {
    const request = getJson(`${API_EN}/surah/${surahNumber}/en.pickthall`)
      .then((result) => {
        const ayat = result?.data?.ayahs;
        if (!Array.isArray(ayat) || ayat.some((ayah) => !ayah.text || !Number.isInteger(ayah.numberInSurah))) {
          throw new Error('Format terjemahan Inggris tidak sesuai.');
        }
        return ayat;
      })
      .catch((error) => {
        almatsuratEnglishChapterCache.delete(surahNumber);
        throw error;
      });
    almatsuratEnglishChapterCache.set(surahNumber, request);
  }
  return almatsuratEnglishChapterCache.get(surahNumber);
}

async function loadAlmatsuratQuranEntry(id, index, token) {
  const entry = almatsuratQuranEntry(id);
  const list = document.querySelector('#almatsurat-list');
  const card = list?.querySelector(`[data-dhikr-card="${id}"]`);
  if (!card) return;
  try {
    const ayat = await loadAlmatsuratChapter(entry.surahNumber ?? entry.surah);
    const verses = ayat.filter((ayah) => ayah.nomorAyat >= entry.start && ayah.nomorAyat <= entry.end);
    if (verses.length !== entry.end - entry.start + 1 || verses.some((ayah) => !ayah.teksArab || !ayah.teksLatin || !ayah.teksIndonesia)) {
      throw new Error('Sebagian ayat, transliterasi, atau terjemahan belum tersedia.');
    }
    if (token !== almatsuratRenderToken || !card.isConnected) return;
    let englishText = '';
    if (preferences.almatsuratDisplay.includes('english')) {
      try {
        const englishAyat = await loadAlmatsuratEnglishChapter(entry.surahNumber ?? entry.surah);
        const englishVerses = englishAyat.filter((ayah) => ayah.numberInSurah >= entry.start && ayah.numberInSurah <= entry.end);
        if (englishVerses.length !== entry.end - entry.start + 1) throw new Error('Jumlah ayat terjemahan Inggris tidak cocok.');
        englishText = englishVerses.map((ayah) => ayah.text).join(' ');
      } catch {
        englishText = 'Terjemahan Inggris tidak dapat dimuat. Matikan lalu aktifkan kembali pilihan Inggris untuk mencoba lagi.';
      }
    }
    if (token !== almatsuratRenderToken || !card.isConnected) return;
    const basmalaArabic = entry.basmala ? `<span class="dhikr-basmala">${escapeHtml(BASMALAH_TEXT.kemenag)}</span>` : '';
    const basmalaLatin = entry.basmala ? 'Bismillāhir-raḥmānir-raḥīm. ' : '';
    const basmalaMeaning = entry.basmala ? 'Dengan nama Allah, Yang Maha Pengasih lagi Maha Penyayang. ' : '';
    const basmalaEnglish = entry.basmala ? 'In the name of Allah, the Beneficent, the Merciful. ' : '';
    const arabic = `${basmalaArabic}${verses.map((ayah) => `${escapeHtml(ayah.teksArab)} <span class="dhikr-ayah-number">(${toArabicNumerals(ayah.nomorAyat)})</span>`).join(' ')}`;
    const latin = `${basmalaLatin}${verses.map((ayah) => ayah.teksLatin).join(' ')}`;
    const meaning = `${basmalaMeaning}${verses.map((ayah) => ayah.teksIndonesia).join(' ')}`;
    card.outerHTML = almatsuratCardMarkup(entry, index, {
      arabic,
      latin,
      meaning,
      english: `${basmalaEnglish}${englishText}`,
      subtitle: `QS. ${entry.title} ${entry.start}–${entry.end}`,
      reference: 'Teks Al-Qur’an · EQuran.id',
    });
    updateAlmatsuratCounters();
  } catch (error) {
    if (token !== almatsuratRenderToken || !card.isConnected) return;
    card.innerHTML = `<p class="almatsurat-error">Bacaan belum dapat dimuat: ${escapeHtml(error.message)} <button type="button" class="text-button" data-almatsurat-retry="${id}" data-almatsurat-index="${index}">Coba lagi</button></p>`;
    card.removeAttribute('aria-busy');
  }
}

// Susunan bacaan untuk versi dan waktu terpilih; bacaan dengan `period` hanya tampil pada waktu itu.
function almatsuratOrderFor(version, period) {
  return (ALMATSURAT_ORDER[version] ?? []).filter((id) => {
    const only = (ALMATSURAT_QURAN[id] ?? ALMATSURAT_DHIKR[id])?.period;
    return !only || only === period;
  });
}

function almatsuratOrder() {
  return almatsuratOrderFor(almatsuratVersion, almatsuratPeriod);
}

// resume: buka di bacaan pertama yang belum selesai (saat halaman dibuka atau waktu/versi diganti).
function drawAlmatsurat({ resume = false } = {}) {
  const list = document.querySelector('#almatsurat-list');
  if (!list) return;
  if (!almatsuratLoaded) {
    list.setAttribute('aria-busy', 'true');
    list.innerHTML = '<div class="empty-state">Memuat bacaan…</div>';
    loadAlmatsuratData().then(() => drawAlmatsurat({ resume })).catch(() => {
      list.removeAttribute('aria-busy');
      list.innerHTML = '<div class="empty-state">Bacaan gagal dimuat. Periksa koneksi lalu buka tab ini lagi.</div>';
    });
    return;
  }
  almatsuratHousekeeping();
  if (!almatsuratPeriodChosen) almatsuratPeriod = autoAlmatsuratPeriod();
  const token = ++almatsuratRenderToken;
  const order = almatsuratOrder();
  applyAlmatsuratDisplay();
  document.querySelectorAll('[data-almatsurat-period]').forEach((button) => {
    const selected = button.dataset.almatsuratPeriod === almatsuratPeriod;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  document.querySelectorAll('[data-almatsurat-version]').forEach((button) => {
    const selected = button.dataset.almatsuratVersion === almatsuratVersion;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  list.setAttribute('aria-busy', 'true');
  list.innerHTML = order.map((id, index) => {
    if (ALMATSURAT_QURAN[id]) return almatsuratQuranPlaceholder(almatsuratQuranEntry(id), index);
    const periodText = (value) => typeof value === 'string' ? value : value[almatsuratPeriod];
    const entry = { id, ...ALMATSURAT_DHIKR[id] };
    entry.title = periodText(entry.title);
    return almatsuratCardMarkup(entry, index, {
      arabic: escapeHtml(periodText(entry.arabic)),
      latin: periodText(entry.latin),
      meaning: periodText(entry.meaning),
      english: periodText(entry.english),
      reference: entry.reference ?? 'Susunan Al-Ma’tsūrāt',
      note: entry.note,
    });
  }).join('');
  updateAlmatsuratCounters();
  // Lanjutkan dari bacaan pertama yang belum selesai. Kartu ayat dimuat menyusul dan mengubah tinggi
  // halaman, jadi posisinya dirapikan lagi setelah selesai dimuat, selama pengguna belum menggulir sendiri.
  const resumeIndex = resume ? firstUnfinishedAlmatsurat() : -1;
  let userScrolled = false;
  const markScrolled = () => { userScrolled = true; };
  if (resumeIndex > 0) {
    ['wheel', 'touchstart', 'keydown'].forEach((type) => window.addEventListener(type, markScrolled, { once: true, passive: true }));
    requestAnimationFrame(() => scrollToAlmatsuratCard(order[resumeIndex]));
    showToast(`Melanjutkan dari bacaan ke-${resumeIndex + 1}`);
  }
  Promise.all(order.filter((id) => ALMATSURAT_QURAN[id])
    .map((id) => loadAlmatsuratQuranEntry(id, order.indexOf(id), token)))
    .finally(() => {
      if (token !== almatsuratRenderToken) return;
      list.removeAttribute('aria-busy');
      if (resumeIndex > 0) {
        if (!userScrolled) scrollToAlmatsuratCard(order[resumeIndex], false);
        ['wheel', 'touchstart', 'keydown'].forEach((type) => window.removeEventListener(type, markScrolled));
      }
    });
}

function updateAlmatsuratUrl() {
  const url = new URL(location.href);
  url.searchParams.set('kategori', 'almatsurat');
  url.searchParams.set('versi', almatsuratVersion);
  // Waktu hanya ditulis di alamat bila dipilih sendiri, agar memuat ulang tetap memakai waktu otomatis.
  if (almatsuratPeriodChosen) url.searchParams.set('waktu', almatsuratPeriod);
  else url.searchParams.delete('waktu');
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

function bindAlmatsuratControls() {
  document.querySelectorAll('[data-almatsurat-period]').forEach((button) => button.addEventListener('click', () => {
    almatsuratPeriod = button.dataset.almatsuratPeriod;
    almatsuratPeriodChosen = true;
    updateAlmatsuratUrl();
    drawAlmatsurat({ resume: true });
  }));
  document.querySelectorAll('[data-almatsurat-version]').forEach((button) => button.addEventListener('click', () => {
    almatsuratVersion = button.dataset.almatsuratVersion;
    updateAlmatsuratUrl();
    drawAlmatsurat({ resume: true });
  }));
  document.querySelectorAll('[data-almatsurat-display]').forEach((button) => button.addEventListener('click', () => {
    const field = button.dataset.almatsuratDisplay;
    const selected = new Set(preferences.almatsuratDisplay);
    if (selected.has(field)) {
      if (selected.size === 1) {
        showToast('Pilih setidaknya satu jenis teks');
        return;
      }
      selected.delete(field);
    } else {
      selected.add(field);
    }
    preferences.almatsuratDisplay = ALMATSURAT_DISPLAY_FIELDS.filter((item) => selected.has(item));
    savePreferences();
    // Jaga bacaan yang sedang dilihat tetap di tempatnya saat teks disembunyikan/ditampilkan.
    const anchor = [...document.querySelectorAll('#almatsurat-list .almatsurat-card')].find((card) => card.getBoundingClientRect().bottom > window.innerHeight / 3);
    const anchorId = anchor?.dataset.dhikrCard;
    const anchorTop = anchor?.getBoundingClientRect().top;
    // Terjemahan Inggris ayat baru dimuat saat dipilih; pilihan lain cukup disembunyikan/ditampilkan.
    if (field === 'english' && selected.has('english')) drawAlmatsurat();
    else applyAlmatsuratDisplay();
    const moved = anchorId && document.querySelector(`#almatsurat-list [data-dhikr-card="${anchorId}"]`);
    if (moved) window.scrollBy(0, moved.getBoundingClientRect().top - anchorTop);
  }));
  document.querySelector('#almatsurat-list')?.addEventListener('click', (event) => {
    const counter = event.target.closest('[data-almatsurat-count]');
    if (counter) {
      const id = counter.dataset.almatsuratCount;
      const count = changeAlmatsuratCount(id, 1);
      // Bacaan selesai: arahkan ke bacaan berikutnya yang belum selesai bila belum terlihat.
      if (count !== null && count >= almatsuratTarget(id)) {
        const order = almatsuratOrder();
        const next = firstUnfinishedAlmatsurat(order.indexOf(id) + 1);
        const nextCard = next >= 0 ? document.querySelector(`#almatsurat-list [data-dhikr-card="${order[next]}"]`) : null;
        const rect = nextCard?.getBoundingClientRect();
        if (rect && (rect.top > window.innerHeight * 0.6 || rect.bottom < 0)) {
          setTimeout(() => scrollToAlmatsuratCard(order[next]), 450);
        }
      }
      return;
    }
    const undo = event.target.closest('[data-almatsurat-undo]');
    if (undo) {
      changeAlmatsuratCount(undo.dataset.almatsuratUndo, -1);
      return;
    }
    const retry = event.target.closest('[data-almatsurat-retry]');
    if (retry) loadAlmatsuratQuranEntry(retry.dataset.almatsuratRetry, Number(retry.dataset.almatsuratIndex), almatsuratRenderToken);
  });
  // Panel "Tampilan": dibuka dari tombol di atas halaman atau dari bilah progres yang menempel.
  const sheet = document.querySelector('#almatsurat-sheet');
  if (sheet) {
    document.querySelectorAll('[data-almatsurat-sheet-open]').forEach((button) => button.addEventListener('click', () => {
      // Penggeser ukuran huruf mungkin sudah diubah di tempat lain (mis. Pengaturan).
      sheet.querySelectorAll('[data-text-size]').forEach((input) => { input.value = String(preferences[input.dataset.textSize]); });
      sheet.querySelectorAll('[data-text-size-value]').forEach((output) => { output.textContent = textSizeValueText(output.dataset.textSizeValue); });
      openDialog(sheet);
    }));
    sheet.querySelector('[data-almatsurat-sheet-close]').addEventListener('click', () => closeDialog(sheet));
    closeOnBackdrop(sheet);
  }
  document.querySelector('[data-almatsurat-reset]')?.addEventListener('click', () => {
    if (sheet) closeDialog(sheet);
    const key = almatsuratStorageKey();
    try {
      const before = localStorage.getItem(key);
      localStorage.removeItem(key);
      updateAlmatsuratCounters();
      showToast('Hitungan dzikir direset', before === null ? null : {
        label: 'Batalkan',
        run: () => {
          localStorage.setItem(key, before);
          updateAlmatsuratCounters();
          showToast('Hitungan dikembalikan');
        },
      });
    } catch {
      showToast('Hitungan tidak dapat direset di perangkat ini');
    }
  });
  bindDhikrFocus();
}

/* ---------- Mode fokus dzikir ----------
   Satu bacaan per layar; ketuk teks atau tombol bulat untuk menghitung. Saat hitungan penuh,
   otomatis pindah ke bacaan berikutnya yang belum selesai. Isi bacaan disalin dari kartu di daftar,
   sehingga pilihan teks (Arab/Latin/Indonesia/Inggris) dan ukuran huruf ikut berlaku. */
// Panel Tampilan Al-Ma'tsurat (dari bawah layar): bisa dibuka dari atas halaman maupun dari bilah
// progres yang menempel saat menggulir.
function almatsuratSheetMarkup() {
  return `<dialog id="almatsurat-sheet" class="sheet" aria-labelledby="almatsurat-sheet-title">
    <div class="sheet-head"><div><span class="eyebrow">AL-MA’TSURAT</span><h2 id="almatsurat-sheet-title">Tampilan</h2></div><button type="button" class="icon-button" data-almatsurat-sheet-close aria-label="Tutup">${icon('close')}</button></div>
    <section class="sheet-section"><h3>Teks yang ditampilkan</h3>
      <div class="almatsurat-display-list" role="group" aria-label="Pilih kombinasi teks">
        ${ALMATSURAT_DISPLAY_FIELDS.map((field) => `<button type="button" class="almatsurat-choice ${preferences.almatsuratDisplay.includes(field) ? 'active' : ''}" data-almatsurat-display="${field}" aria-pressed="${preferences.almatsuratDisplay.includes(field)}">${ALMATSURAT_DISPLAY_LABELS[field]}</button>`).join('')}
      </div>
    </section>
    <section class="sheet-section"><h3>Ukuran huruf</h3>
      ${textSizeControlsMarkup()}
      <small class="sheet-note">Berlaku juga untuk halaman Al-Qur’an dan Hadis.</small>
    </section>
    <section class="sheet-section"><h3>Hitungan</h3>
      <button type="button" class="almatsurat-reset" data-almatsurat-reset>${icon('trash')}Reset hitungan hari ini</button>
    </section>
  </dialog>`;
}

function dhikrFocusMarkup() {
  return `<dialog class="dhikr-focus" id="dhikr-focus" aria-labelledby="dhikr-focus-title">
    <div class="dhikr-focus-top">
      <button type="button" class="icon-button" data-focus-close aria-label="Tutup mode fokus" title="Tutup">${icon('close')}</button>
      <div class="dhikr-focus-meta"><span data-focus-position></span><strong id="dhikr-focus-title" data-focus-title></strong></div>
      <span class="dhikr-repeat" data-focus-repeat></span>
    </div>
    <div class="dhikr-focus-progress" aria-hidden="true"><i></i></div>
    <div class="dhikr-focus-body" data-focus-body></div>
    <div class="dhikr-focus-bar">
      <div class="dhikr-focus-side">
        <button type="button" class="dhikr-focus-nav" data-focus-step="-1" aria-label="Bacaan sebelumnya" title="Bacaan sebelumnya">${icon('chevronLeft')}</button>
        <button type="button" class="dhikr-focus-minus" data-focus-minus aria-label="Kurangi satu hitungan" title="Kurangi satu hitungan">−1</button>
      </div>
      <button type="button" class="dhikr-focus-count" data-focus-count></button>
      <div class="dhikr-focus-side end">
        <button type="button" class="dhikr-focus-nav" data-focus-step="1" aria-label="Bacaan berikutnya" title="Bacaan berikutnya">${icon('chevronRight')}</button>
      </div>
    </div>
    <p class="dhikr-focus-hint">Ketuk teks atau tombol bulat untuk menghitung</p>
  </dialog>`;
}

function renderDhikrFocus() {
  const dialog = document.querySelector('#dhikr-focus');
  if (!dialog) return;
  const order = almatsuratOrder();
  dhikrFocus.index = Math.min(Math.max(dhikrFocus.index, 0), order.length - 1);
  const id = order[dhikrFocus.index];
  const progress = almatsuratProgress();
  const target = almatsuratTarget(id);
  const count = almatsuratCount(progress, id);
  const complete = count >= target;
  const doneTotal = order.filter((item) => almatsuratCount(progress, item) >= almatsuratTarget(item)).length;
  const card = document.querySelector(`#almatsurat-list [data-dhikr-card="${id}"]`);
  const loading = !card || card.getAttribute('aria-busy') === 'true';
  const title = card?.querySelector('h3')?.textContent ?? '';

  dialog.querySelector('[data-focus-position]').textContent = `Bacaan ${dhikrFocus.index + 1} dari ${order.length} · ${almatsuratPeriodLabel()}`;
  dialog.querySelector('[data-focus-title]').textContent = dhikrFocus.finished ? 'Alhamdulillah' : title;
  dialog.querySelector('[data-focus-repeat]').textContent = dhikrFocus.finished ? '' : `${target}×`;
  dialog.querySelector('.dhikr-focus-progress i').style.width = `${(doneTotal / order.length) * 100}%`;
  dialog.classList.toggle('is-finished', dhikrFocus.finished);
  dialog.classList.toggle('is-complete', complete);

  const body = dialog.querySelector('[data-focus-body]');
  if (dhikrFocus.finished) {
    const { streak } = almatsuratStreak(almatsuratPeriod);
    body.innerHTML = `<div class="dhikr-focus-done">${icon('check')}<h3>Dzikir ${almatsuratPeriod} selesai</h3><p>Semua ${order.length} bacaan Al-Ma’tsurat ${almatsuratVersion === 'sughra' ? 'Sugra' : 'Kubra'} hari ini sudah dibaca.${streak > 1 ? ` ${streak} hari berturut-turut.` : ''} Semoga Allah menerima.</p><button type="button" class="primary-button" data-focus-close>Selesai</button></div>`;
    dhikrFocus.renderedId = null;
  } else if (dhikrFocus.renderedId !== id || dhikrFocus.renderedLoading !== loading || dhikrFocus.renderedCard !== card) {
    // Isi hanya diganti saat pindah bacaan atau selesai dimuat, agar posisi gulir teks panjang tidak hilang.
    if (loading) {
      body.innerHTML = '<p class="almatsurat-loading"><span class="spinner" aria-hidden="true"></span>Memuat teks Al-Qur’an…</p>';
    } else {
      body.replaceChildren(...[...card.querySelectorAll('.dhikr-arabic, .dhikr-latin, .dhikr-meaning, .dhikr-english, .dhikr-note, .almatsurat-error')].map((node) => node.cloneNode(true)));
    }
    body.scrollTop = 0;
    dhikrFocus.renderedId = id;
    dhikrFocus.renderedLoading = loading;
    dhikrFocus.renderedCard = card;
  }

  const countButton = dialog.querySelector('[data-focus-count]');
  countButton.innerHTML = complete ? `${icon('check')}<small>Selesai</small>` : `<b>${count}</b><small>dari ${target}</small>`;
  countButton.style.setProperty('--p', String(Math.round((count / target) * 100)));
  countButton.classList.toggle('complete', complete);
  countButton.setAttribute('aria-label', complete ? `${title} selesai. Ketuk untuk bacaan berikutnya` : `Hitung ${title}: ${count} dari ${target}`);
  dialog.querySelector('[data-focus-minus]').disabled = count === 0 || dhikrFocus.finished;
  dialog.querySelector('[data-focus-step="-1"]').disabled = dhikrFocus.index === 0 && !dhikrFocus.finished;
  dialog.querySelector('[data-focus-step="1"]').disabled = dhikrFocus.index === order.length - 1 || dhikrFocus.finished;
}

function goDhikrFocus(index, { finished = false } = {}) {
  clearTimeout(dhikrFocus.advanceTimer);
  dhikrFocus.index = index;
  dhikrFocus.finished = finished;
  renderDhikrFocus();
}

// Ke bacaan berikutnya yang belum selesai; bila semua selesai, tampilkan layar penutup.
function advanceDhikrFocus() {
  const next = firstUnfinishedAlmatsurat(dhikrFocus.index + 1);
  if (next < 0) goDhikrFocus(dhikrFocus.index, { finished: true });
  else goDhikrFocus(next);
}

function countDhikrFocus() {
  if (dhikrFocus.finished) return;
  const id = almatsuratOrder()[dhikrFocus.index];
  const target = almatsuratTarget(id);
  if (almatsuratCount(almatsuratProgress(), id) >= target) {
    advanceDhikrFocus();
    return;
  }
  const count = changeAlmatsuratCount(id, 1);
  const button = document.querySelector('[data-focus-count]');
  button?.classList.remove('pulse');
  void button?.offsetWidth; // mulai ulang animasi denyut
  button?.classList.add('pulse');
  if (count !== null && count >= target) {
    clearTimeout(dhikrFocus.advanceTimer);
    dhikrFocus.advanceTimer = setTimeout(advanceDhikrFocus, 700);
  }
}

// Layar tetap menyala selama mode fokus (bila didukung browser).
async function keepScreenOn(enabled) {
  try {
    if (enabled && 'wakeLock' in navigator && !dhikrFocus.wakeLock) {
      dhikrFocus.wakeLock = await navigator.wakeLock.request('screen');
      dhikrFocus.wakeLock.addEventListener('release', () => { dhikrFocus.wakeLock = null; });
    } else if (!enabled && dhikrFocus.wakeLock) {
      await dhikrFocus.wakeLock.release();
      dhikrFocus.wakeLock = null;
    }
  } catch { /* tidak didukung atau ditolak: abaikan */ }
}

document.addEventListener('visibilitychange', () => {
  if (dhikrFocus.open && document.visibilityState === 'visible') keepScreenOn(true);
});

function openDhikrFocus() {
  const dialog = document.querySelector('#dhikr-focus');
  if (!dialog || !almatsuratLoaded) return;
  const start = firstUnfinishedAlmatsurat();
  dhikrFocus.open = true;
  dhikrFocus.renderedId = null;
  goDhikrFocus(start < 0 ? 0 : start, { finished: start < 0 });
  openDialog(dialog);
  dialog.querySelector('[data-focus-count]')?.focus({ preventScroll: true });
  keepScreenOn(true);
}

function bindDhikrFocus() {
  const dialog = document.querySelector('#dhikr-focus');
  if (!dialog) return;
  document.querySelector('[data-focus-open]')?.addEventListener('click', openDhikrFocus);
  dialog.addEventListener('close', () => {
    dhikrFocus.open = false;
    clearTimeout(dhikrFocus.advanceTimer);
    keepScreenOn(false);
    // Kembali ke daftar di bacaan yang terakhir dibuka di mode fokus.
    const id = almatsuratOrder()[dhikrFocus.index];
    if (id && !dhikrFocus.finished) scrollToAlmatsuratCard(id, false);
  });
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-focus-close]')) {
      closeDialog(dialog);
      return;
    }
    const step = event.target.closest('[data-focus-step]');
    if (step) {
      const index = dhikrFocus.finished ? dhikrFocus.index : dhikrFocus.index + Number(step.dataset.focusStep);
      goDhikrFocus(Math.min(Math.max(index, 0), almatsuratOrder().length - 1));
      return;
    }
    const retry = event.target.closest('[data-almatsurat-retry]');
    if (retry) {
      loadAlmatsuratQuranEntry(retry.dataset.almatsuratRetry, Number(retry.dataset.almatsuratIndex), almatsuratRenderToken);
      return;
    }
    if (event.target.closest('[data-focus-minus]')) {
      clearTimeout(dhikrFocus.advanceTimer);
      changeAlmatsuratCount(almatsuratOrder()[dhikrFocus.index], -1);
      return;
    }
    if (event.target.closest('[data-focus-count]')) {
      countDhikrFocus();
      return;
    }
    // Ketukan pada teks ikut menghitung, kecuali saat memilih teks atau mengetuk tombol/tautan.
    if (event.target.closest('[data-focus-body]') && !event.target.closest('button, a') && !window.getSelection()?.toString()) {
      countDhikrFocus();
    }
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      goDhikrFocus(Math.min(Math.max(dhikrFocus.index + delta, 0), almatsuratOrder().length - 1));
    } else if ((event.key === ' ' || event.key === 'Enter') && !event.target.closest('button')) {
      event.preventDefault();
      countDhikrFocus();
    }
  });
}

function applyAlmatsuratDisplay() {
  const catalog = document.querySelector('#almatsurat-catalog');
  if (!catalog) return;
  for (const field of ALMATSURAT_DISPLAY_FIELDS) {
    catalog.classList.toggle(`hide-dhikr-${field}`, !preferences.almatsuratDisplay.includes(field));
  }
  document.querySelectorAll('[data-almatsurat-display]').forEach((button) => {
    const selected = preferences.almatsuratDisplay.includes(button.dataset.almatsuratDisplay);
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

// Isi tab Al-Ma'tsurat: dipasang sekali tiap kali beranda digambar, lalu daftar bacaannya digambar.
function almatsuratCatalogMarkup() {
  return `      <div class="section-heading"><div><span class="eyebrow">DZIKIR PAGI & PETANG</span><h2>Al-Ma’tsurat</h2></div></div>
      <p class="almatsurat-intro">Pilih waktu dan versi bacaan. Ketuk penghitung setiap selesai membaca satu kali.</p>
      <div class="almatsurat-controls">
        <div class="almatsurat-control-group" role="group" aria-label="Waktu dzikir">
          <button type="button" class="almatsurat-choice ${almatsuratPeriod === 'pagi' ? 'active' : ''}" data-almatsurat-period="pagi" aria-pressed="${almatsuratPeriod === 'pagi'}">${icon('sunrise')}Pagi</button>
          <button type="button" class="almatsurat-choice ${almatsuratPeriod === 'petang' ? 'active' : ''}" data-almatsurat-period="petang" aria-pressed="${almatsuratPeriod === 'petang'}">${icon('sunset')}Petang</button>
        </div>
        <div class="almatsurat-control-group" role="group" aria-label="Versi Al-Ma’tsurat">
          <button type="button" class="almatsurat-choice ${almatsuratVersion === 'sughra' ? 'active' : ''}" data-almatsurat-version="sughra" aria-pressed="${almatsuratVersion === 'sughra'}">Sugra</button>
          <button type="button" class="almatsurat-choice ${almatsuratVersion === 'kubra' ? 'active' : ''}" data-almatsurat-version="kubra" aria-pressed="${almatsuratVersion === 'kubra'}">Kubra</button>
        </div>
        <div class="almatsurat-menu">
          <button type="button" class="almatsurat-menu-toggle" data-almatsurat-sheet-open aria-haspopup="dialog">${icon('sliders')}Tampilan</button>
        </div>
      </div>
      <p class="almatsurat-note" role="note">Al-Ma’tsurat adalah susunan wirid. Derajat riwayat sebagian bacaan berbeda; catatan sumber ditampilkan pada bacaan terkait.</p>
      <div class="almatsurat-progress" id="almatsurat-progress" role="status" aria-live="off">
        <div class="almatsurat-progress-text"><strong data-almatsurat-done></strong><span data-almatsurat-session></span></div>
        <div class="almatsurat-progress-bar"><i></i></div>
        <div class="almatsurat-progress-foot"><small data-almatsurat-streak></small><div class="almatsurat-progress-actions"><button type="button" class="almatsurat-sheet-button" data-almatsurat-sheet-open aria-haspopup="dialog" aria-label="Tampilan dan ukuran huruf" title="Tampilan">${icon('sliders')}</button><button type="button" class="almatsurat-focus-start" data-focus-open>${icon('play')}Mode fokus</button></div></div>
      </div>
      <div class="almatsurat-list" id="almatsurat-list" aria-live="polite"></div>
      <p class="almatsurat-source">Susunan mengikuti Al-Wazifah as-Sugra dan al-Kubra karya Hasan al-Banna. Teks, latin, dan terjemahan Indonesia ayat dari EQuran.id; terjemahan Inggris Al-Qur’an dari AlQuran Cloud (Pickthall). Terjemahan Inggris doa disusun untuk aplikasi.</p>
      ${dhikrFocusMarkup()}
      ${almatsuratSheetMarkup()}`;
}

export function openAlmatsurat() {
  const section = document.querySelector('#almatsurat-catalog');
  if (!section) return;
  if (!section.querySelector('#almatsurat-list')) {
    section.innerHTML = almatsuratCatalogMarkup();
    bindAlmatsuratControls();
  }
  if (!section.hidden) updateAlmatsuratUrl();
  drawAlmatsurat({ resume: true });
}
