import './style.css';
import Tajweed from 'tajweed-highlight';
import {
  TAJWEED_RULES, TAJWEED_FAMILIES, upgradeLegacyHtml, parseTajweedVerse, colorWord, colorVerseText,
} from './tajweed.js';
import { icon, BRAND_MARK } from './icons.js';
import { validateApiData } from './validate.js';
import { shareAyahImage, shareTextImage, textImageFits } from './share.js';
import {
  backupFileName, clearAppData, collectBackup, dataFromStorage, parseBackup, restoreBackup, summarizeData,
} from './backup.js';
import {
  loadSearchIndex, searchIndexReady, isArabicQuery, normalizeArabic, parseReference, queryTerms, searchVerses, highlightPattern,
} from './search.js';
import { ASMAUL_HUSNA_ARABIC } from './asmaul-husna-arabic.js';
import { ASMAUL_HUSNA_DATA } from './asmaul-husna-data.js';
import {
  DEFAULT_COLLECTION, ayahKey, savedState, getSavedItem, savedCount, saveItem, removeItem, addCollection, renameCollection, deleteCollection,
} from './saved.js';
import {
  TARGET_OPTIONS, markAyahsRead, setDailyTarget, startNewKhatam, progressSummary,
} from './progress.js';
import {
  offlineSupported, downloadedCount, totalDownloadedBytes, localAudioUrl, prepareLocalAudio, downloadAudio, deleteAudio, deleteAllAudio, syncDownloadedWithCache,
} from './audio-offline.js';
import {
  MUSHAF_FONT, kemenagWords, applyKemenagText, loadMushafLayout, mushafBookMarkup, fitMushafBook, fitBookHeight, scrollBookToPage, stepBook, visiblePages,
} from './mushaf.js';
import {
  almatsuratDayFor, almatsuratPeriodAt, almatsuratStreakFrom, dailyIndex, defaultAlmatsuratBoundaries,
  arbainMatcher, asmaMatcher, localDayString, setAlmatsuratHistory, shiftDay, weeklyIndex,
} from './daily.js';
import { loadState as loadMutabaah, dayScore as mutabaahDayScore, needsReminder as mutabaahNeedsReminder } from './mutabaah.js';

const API_ID = 'https://equran.id/api/v2';
const API_EN = 'https://api.alquran.cloud/v1';
const API_TAFSIR_WAJIZ = 'https://api.quran.gading.dev';
const API_QURAN_CDN = 'https://api.qurancdn.com/api/qdc';
const SYNC_RECITER_ID = 'mishari-sync';
const KIDS_RECITER_ID = 'minshawi-anak';
const KIDS_AUDIO_BASE = 'https://everyayah.com/data/Minshawy_Teacher_128kbps';
const RECITERS = [
  { id: '01', name: 'Abdullah Al-Juhany' },
  { id: '02', name: 'Abdul Muhsin Al-Qasim' },
  { id: '03', name: 'Abdurrahman As-Sudais' },
  { id: '04', name: 'Ibrahim Al-Dossari' },
  { id: '05', name: 'Misyari Rasyid Al-Afasi' },
  { id: '06', name: 'Yasser Al-Dosari' },
  { id: SYNC_RECITER_ID, name: 'Mishari Al-Afasy · sinkron kata' },
  { id: KIDS_RECITER_ID, name: 'Al-Minshawi bersama anak-anak' },
];
const QUICK_ACCESS = [
  { href: '/?nomor=36', arabic: 'يس', name: 'Yasin' },
  { href: '/?nomor=18', arabic: 'الكهف', name: 'Al-Kahfi' },
  { href: '/?nomor=67', arabic: 'الملك', name: 'Al-Mulk' },
  { href: '/?nomor=56', arabic: 'الواقعة', name: "Al-Waqi'ah" },
  { href: '/?nomor=55', arabic: 'الرحمن', name: 'Ar-Rahman' },
  { href: '/?juz=30', arabic: 'جزء عمّ', name: 'Juz 30' },
  { href: '/?kategori=asmaulhusna', arabic: 'الأسماء الحسنى', name: 'Asmaul Husna' },
  { href: '/?kategori=almatsurat', arabic: 'أذكار الصباح والمساء', name: 'Al-Ma’tsurat' },
  { href: '/?kategori=arbain', arabic: 'الأربعون النووية', name: 'Arba’in Nawawi' },
  { href: '/?kategori=mutabaah', arabic: 'المتابعة اليومية', name: 'Mutabaah' },
];
const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5];
const REPEAT_AYAH_OPTIONS = [1, 2, 3, 5, 10];
const REPEAT_RANGE_OPTIONS = [1, 2, 3, 5];

function kidsAudioUrl(surahNumber, ayahNumber) {
  return `${KIDS_AUDIO_BASE}/${String(surahNumber).padStart(3, '0')}${String(ayahNumber).padStart(3, '0')}.mp3`;
}

function withKidsAudio(audio, surahNumber, ayahNumber) {
  return { ...(audio ?? {}), [KIDS_RECITER_ID]: kidsAudioUrl(surahNumber, ayahNumber) };
}

const APP_VERSION = '1.3';
const app = document.querySelector('#app');
const ALMATSURAT_DISPLAY_FIELDS = ['arabic', 'latin', 'meaning', 'english'];
const ALMATSURAT_DISPLAY_LABELS = { arabic: 'Arab', latin: 'Latin', meaning: 'Indonesia', english: 'Inggris' };
const ALMATSURAT_DEFAULT_DISPLAY = ['arabic', 'latin', 'meaning'];
const THEMES = [['system', 'Sistem'], ['light', 'Terang'], ['dark', 'Gelap'], ['sepia', 'Sepia']];
let hadSavedSettings = false;
try { hadSavedSettings = localStorage.getItem('nurquran-settings') !== null; } catch { /* anggap pengguna baru */ }
const preferences = readJson('nurquran-settings', {
  readingMode: 'standard', qari: '05', tajwid: true, latin: true, indonesia: true, english: false, dark: false,
});
// Pengguna lama tetap memakai tema pilihannya; pengguna baru mengikuti tema perangkat.
if (!THEMES.some(([value]) => value === preferences.theme)) {
  preferences.theme = hadSavedSettings ? (preferences.dark ? 'dark' : 'light') : 'system';
}
preferences.qari ??= '05';
preferences.playbackRate ??= 1;
preferences.repeatAyah ??= 1;
preferences.repeatRange ??= 1;
preferences.hideArabic ??= false;
if (!Array.isArray(preferences.almatsuratDisplay)) {
  const previousDisplay = preferences.almatsuratDisplay;
  preferences.almatsuratDisplay = ALMATSURAT_DISPLAY_FIELDS.includes(previousDisplay)
    ? [previousDisplay]
    : [...ALMATSURAT_DEFAULT_DISPLAY];
}
preferences.almatsuratDisplay = ALMATSURAT_DISPLAY_FIELDS.filter((field) => preferences.almatsuratDisplay.includes(field));
if (!preferences.almatsuratDisplay.length) preferences.almatsuratDisplay = [...ALMATSURAT_DEFAULT_DISPLAY];
// Ukuran huruf mode Mushaf disimpan terpisah: bawaan "sedang" = 15 baris persis mushaf cetak.
preferences.mushafSize ??= 'medium';
// Ukuran teks Arab dan terjemahan/latin diatur terpisah, masing-masing dengan penggeser bertingkat.
// Satuan rem agar ikut membesar bila pengguna memperbesar huruf di pengaturan HP.
const ARABIC_LEVELS = [1.75, 2, 2.25, 2.5, 2.75, 3, 3.375, 3.75]; // 28–60px pada ukuran huruf standar
const TRANSLATION_LEVELS = [0.8125, 0.875, 0.9375, 1, 1.0625, 1.1875, 1.3125, 1.4375]; // 13–23px
const clampLevel = (value, levels, fallback) => (Number.isInteger(value) && value >= 1 && value <= levels.length ? value : fallback);
if (!Number.isInteger(preferences.arabicLevel) || !Number.isInteger(preferences.translationLevel)) {
  // Pengguna lama: ubah pilihan A−/A/A+/A++ ke tingkat terdekat.
  const old = preferences.arabicSize;
  preferences.arabicLevel ??= { small: 2, medium: 3, large: 5, xlarge: 7 }[old] ?? 5;
  preferences.translationLevel ??= { large: 5, xlarge: 6 }[old] ?? 3;
}
preferences.arabicLevel = clampLevel(preferences.arabicLevel, ARABIC_LEVELS, 5);
preferences.translationLevel = clampLevel(preferences.translationLevel, TRANSLATION_LEVELS, 3);
delete preferences.arabicSize;

function applyTextSizes() {
  const root = document.documentElement.style;
  root.setProperty('--arabic-size', `${ARABIC_LEVELS[preferences.arabicLevel - 1]}rem`);
  root.setProperty('--translation-size', `${TRANSLATION_LEVELS[preferences.translationLevel - 1]}rem`);
}
applyTextSizes();
// Tulisan Arab: Kemenag RI (Mushaf Standar Indonesia, huruf LPMQ Isep Misbah) atau Madinah (KFGQPC Hafs).
if (!['kemenag', 'madinah'].includes(preferences.script)) preferences.script = 'kemenag';
const SCRIPTS = [['kemenag', 'Kemenag RI'], ['madinah', 'Madinah']];
// Fokus tajwid: hanya satu keluarga hukum yang diberi warna ('all' = semua hukum).
if (!['all', 'nun', 'mim', 'ghunnah', 'mad', 'qalqalah', 'idgham', 'silent'].includes(preferences.tajwidFocus)) preferences.tajwidFocus = 'all';
document.documentElement.dataset.tajwidFocus = preferences.tajwidFocus;
let surahs = [];
// 99 Asmaul Husna tersimpan di dalam aplikasi: langsung tampil dan bisa dibuka offline.
const asmaulHusna = ASMAUL_HUSNA_DATA.map(([latin, arti, arab], index) => ({
  urutan: index + 1, latin, arti, arab, arabWithHarakat: ASMAUL_HUSNA_ARABIC[index],
}));
let asmaFilter = 'all'; // saringan daftar: all | belum | hafal
let arbainFilter = 'all'; // saringan daftar hadis: all | belum | hafal
const arbainReader = { number: 1, revealed: false }; // hadis yang sedang dibuka di tampilan baca
const asmaDetail = { number: 1 }; // nama yang sedang dibuka di tampilan detail
// Tautan "Asma hari ini" (/?kategori=asmaulhusna&asma=7) langsung membuka detail nama itu.
let requestedAsma = Number(new URLSearchParams(location.search).get('asma'));
let currentSurah = null;
let currentJuzData = null;
let tafsirByAyah = new Map();
let tafsirStatus = 'loading';
// Tafsir Wajiz (ringkas) baru diambil saat pengguna memilihnya.
let wajizByAyah = new Map();
let wajizStatus = 'idle';
let tafsirKind = localStorage.getItem('nurquran-tafsir-kind') === 'wajiz' ? 'wajiz' : 'tahlili';
let currentEnglishAyahs = [];
let activeVerseRange = null;
let synchronizedChapter = null;
let audioCurrentAyah = 1;
let audioCurrentJuzIndex = 0;
let audioStatusMessage = '';
let audioOperation = 0;
// Hitungan untuk mode hafalan: berapa kali ayat/rentang saat ini sudah diulang.
let ayahPlayCount = 0;
let rangePlayCount = 0;
// Tampilan mushaf per halaman: data halaman yang sudah dimuat dan halaman yang sedang dibuka.
let mushafLayout = null;
let mushafPage = null;
let requestedSurah = Number(new URLSearchParams(location.search).get('nomor'));
let requestedJuz = Number(new URLSearchParams(location.search).get('juz'));
// Ayat tujuan (mis. dari hasil pencarian): /?nomor=2&ayat=255
let requestedAyah = Number(new URLSearchParams(location.search).get('ayat'));
const initialAlmatsuratParams = new URLSearchParams(location.search);
let almatsuratVersion = initialAlmatsuratParams.get('versi') === 'kubra' ? 'kubra' : 'sughra';
// Waktu dzikir dipilih otomatis (Pagi: Subuh–sebelum Ashar, Petang: Ashar–sebelum Subuh) sampai
// pengguna memilih sendiri atau membuka tautan yang menyebut waktunya.
let almatsuratBoundaryCache = null; // dipakai almatsuratBoundaries(); dideklarasikan sebelum baris di bawah
let prayerModule = null; // modul jadwal shalat, terisi oleh loadAlmatsuratData()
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

const audioPlayer = new Audio();
audioPlayer.preload = 'none';
// Pemutar tersembunyi untuk mengunduh ayat berikutnya lebih awal agar jeda antar ayat lebih singkat.
const audioPrefetcher = new Audio();
audioPrefetcher.preload = 'auto';
audioPrefetcher.muted = true;

function prefetchAudio(url) {
  if (!url || audioPrefetcher.dataset.url === url) return;
  audioPrefetcher.dataset.url = url;
  audioPrefetcher.src = url;
  audioPrefetcher.load();
}

function applyPlaybackRate() {
  const rate = Number(preferences.playbackRate) || 1;
  audioPlayer.defaultPlaybackRate = rate;
  audioPlayer.playbackRate = rate;
}

function repeatAyahTarget() { return Number(preferences.repeatAyah) || 1; }
function repeatRangeTarget() { return Number(preferences.repeatRange) || 1; }

audioPlayer.addEventListener('timeupdate', updateAudioUi);
audioPlayer.addEventListener('loadedmetadata', updateAudioUi);
audioPlayer.addEventListener('play', updateAudioUi);
audioPlayer.addEventListener('pause', updateAudioUi);
audioPlayer.addEventListener('ended', () => {
  const mode = audioPlayer.dataset.audioMode;
  if (mode === 'timed') {
    if (repeatTimedRange()) return;
    audioStatusMessage = 'Rentang selesai';
    setActiveTimedWord(null, null);
    updateAudioUi();
    setActiveAudioAyah(null);
    return;
  }
  // Mode hafalan: ulangi ayat yang sama sebelum lanjut.
  if (ayahPlayCount + 1 < repeatAyahTarget()) {
    ayahPlayCount += 1;
    audioPlayer.currentTime = 0;
    applyPlaybackRate();
    audioPlayer.play().catch(() => { audioStatusMessage = 'Audio gagal diputar.'; updateAudioUi(); });
    updateAudioUi();
    return;
  }
  if (mode === 'juz-ayah' && currentJuzData) {
    if (audioCurrentJuzIndex < currentJuzData.arabic.length - 1) playJuzAyah(audioCurrentJuzIndex + 1, { auto: true });
    else {
      audioStatusMessage = 'Juz selesai';
      setActiveJuzAudioAyah(null);
      updateAudioUi();
    }
    return;
  }
  const range = currentRange();
  if (audioCurrentAyah < range.end) playAyah(audioCurrentAyah + 1, { auto: true });
  else if (rangePlayCount + 1 < repeatRangeTarget()) {
    rangePlayCount += 1;
    playAyah(range.start, { auto: true });
  } else {
    rangePlayCount = 0;
    audioStatusMessage = 'Rentang selesai';
    updateAudioUi();
  }
});
audioPlayer.addEventListener('error', () => {
  if (!audioPlayer.getAttribute('src')) return;
  audioStatusMessage = 'Audio gagal dimuat. Coba qari lain.';
  updateAudioUi();
});

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function plainTextFromHtml(value = '') {
  const parsed = new DOMParser().parseFromString(value, 'text/html');
  parsed.querySelectorAll('br').forEach((lineBreak) => lineBreak.replaceWith(' '));
  return parsed.body.textContent.replace(/\s+/g, ' ').trim();
}

function toArabicNumerals(value) {
  return String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
}

const DATA_CACHE = 'nurquran-data-v1';
const REQUEST_TIMEOUT = 15_000;

// Permintaan yang tidak dijawab dalam 15 detik dibatalkan, agar halaman tidak menunggu tanpa akhir
// saat sinyal lemah.
async function fetchJsonWithTimeout(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const response = await fetch(request, { signal: controller.signal });
    if (!response.ok) throw new Error(`Permintaan data gagal (${response.status})`);
    const copy = response.clone();
    return { data: await response.json(), copy };
  } catch (error) {
    if (controller.signal.aborted) throw new Error('Server tidak menjawab. Periksa koneksi internet, lalu coba lagi.');
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// Data diperiksa (jumlah dan urutan ayat, teks tidak kosong; lihat validate.js) sebelum dipakai dan sebelum
// disimpan, sehingga jawaban server yang salah atau terpotong tidak pernah menimpa salinan yang benar.
async function fetchAndCacheJson(request) {
  const { data, copy } = await fetchJsonWithTimeout(request);
  validateApiData(request.url, data);
  if ('caches' in window) {
    await caches.open(DATA_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
  }
  return data;
}

// Teks Al-Qur'an, terjemahan, dan tafsir tidak berubah, jadi data yang sudah tersimpan langsung dipakai
// (cepat dan hemat kuota), lalu diperbarui di latar belakang hanya bila jawaban baru lolos pemeriksaan.
async function getJson(url) {
  const request = new Request(url);
  if ('caches' in window) {
    const cached = await caches.match(request).catch(() => null);
    if (cached) {
      try {
        const data = validateApiData(url, await cached.json());
        fetchAndCacheJson(request).catch(() => {});
        return data;
      } catch {
        // Salinan rusak atau tidak sesuai: dibuang, lalu diambil ulang dari internet.
        caches.open(DATA_CACHE).then((cache) => cache.delete(request)).catch(() => {});
      }
    }
  }
  return fetchAndCacheJson(request);
}

async function loadSynchronizedChapter(chapterNumber) {
  if (synchronizedChapter?.chapterNumber === chapterNumber) return synchronizedChapter;
  const [audioResult, verseResult] = await Promise.all([
    getJson(`${API_QURAN_CDN}/audio/reciters/7/audio_files?chapter=${chapterNumber}&segments=true&fields=verse_timings`),
    getJson(`${API_QURAN_CDN}/verses/by_chapter/${chapterNumber}?words=true&word_fields=text_uthmani,text_qpc_hafs&fields=text_uthmani&per_page=300`),
  ]);
  const audioFile = audioResult.audio_files?.[0];
  if (!audioFile?.audio_url || !Array.isArray(audioFile.verse_timings) || !Array.isArray(verseResult.verses)) {
    throw new Error('Data audio sinkron tidak lengkap untuk surah ini.');
  }
  const wordsByAyah = new Map(verseResult.verses.map((verse) => [
    verse.verse_number,
    verse.words.filter((word) => word.char_type_name === 'word'),
  ]));
  const timingsByAyah = new Map(audioFile.verse_timings.map((timing) => [
    Number(timing.verse_key.split(':')[1]),
    timing,
  ]));
  const hasInvalidWordPosition = audioFile.verse_timings.some((timing) => {
    const words = wordsByAyah.get(Number(timing.verse_key.split(':')[1])) ?? [];
    return timing.segments.some((segment) => segment.length >= 3 && !words.some((word) => word.position === segment[0]));
  });
  if (hasInvalidWordPosition) throw new Error('Indeks kata dan timestamp tidak cocok.');
  synchronizedChapter = {
    chapterNumber,
    audioUrl: audioFile.audio_url,
    duration: audioFile.duration,
    wordsByAyah,
    timingsByAyah,
  };
  return synchronizedChapter;
}

function savePreferences() {
  localStorage.setItem('nurquran-settings', JSON.stringify(preferences));
}

function applyScript() {
  document.documentElement.dataset.script = preferences.script;
}

/* ---------- Teks Mushaf Madinah per ayat ---------- */

// Teks Madinah (QuranCDN, untuk huruf KFGQPC Hafs) dimuat bila tulisan Madinah dipilih.
// Teks bawaan (EQuran.id) adalah Rasm Usmani Indonesia (Kemenag).
const madinahText = new Map();

async function loadMadinahText({ chapter, juz }) {
  const url = chapter
    ? `${API_QURAN_CDN}/verses/by_chapter/${chapter}?fields=text_qpc_hafs&per_page=300`
    : `${API_QURAN_CDN}/verses/by_juz/${juz}?fields=text_qpc_hafs&per_page=1000`;
  const result = await getJson(url);
  for (const verse of result.verses ?? []) {
    // Teks ini diakhiri nomor ayat; nomor ayat digambar sendiri oleh aplikasi.
    if (verse.text_qpc_hafs) madinahText.set(verse.verse_key, verse.text_qpc_hafs.replace(/[\s\u00a0]*[\u0660-\u0669]+\s*$/, ''));
  }
}

/* ---------- Legenda tajwid, mode fokus, dan penjelasan hukum ---------- */

function tajwidLegendMarkup() {
  const focus = preferences.tajwidFocus;
  const rulesOf = (fam) => Object.entries(TAJWEED_RULES).filter(([rule, info]) => info.fam === fam && rule !== 'slnt');
  return `<div class="tajwid-legend" id="tajwid-legend">
    <div class="legend-head"><strong>Panduan warna tajwid</strong><small>Ketuk huruf berwarna untuk melihat nama hukumnya</small></div>
    <div class="tj-focus" role="group" aria-label="Fokus hukum tajwid"><span>Fokus</span>
      <button type="button" data-tj-focus="all" class="${focus === 'all' ? 'selected' : ''}" aria-pressed="${focus === 'all'}">Semua</button>
      ${TAJWEED_FAMILIES.map(([fam, label]) => `<button type="button" data-tj-focus="${fam}" class="${focus === fam ? 'selected' : ''}" aria-pressed="${focus === fam}">${label}</button>`).join('')}
    </div>
    <div class="tj-groups">${TAJWEED_FAMILIES.map(([fam, label]) => `<div class="tj-group${focus !== 'all' && focus !== fam ? ' dim' : ''}"><strong>${label}</strong><div>${rulesOf(fam).map(([rule, info]) => `<span class="tj-key"><i class="tj-swatch" style="background:var(--tj-${rule})"></i>${escapeHtml(info.name)}</span>`).join('')}</div></div>`).join('')}</div>
    <p>Data hukum tajwid dari Quran.com (ditandai per huruf). Izhar tidak diberi warna karena dibaca jelas. Tetap periksa bacaan bersama guru.</p>
  </div>`;
}

function setTajwidFocus(focus) {
  preferences.tajwidFocus = focus;
  savePreferences();
  document.documentElement.dataset.tajwidFocus = focus;
  document.querySelectorAll('#tajwid-legend').forEach((legend) => { legend.outerHTML = tajwidLegendMarkup(); });
  if (focus !== 'all' && !preferences.tajwid) {
    preferences.tajwid = true;
    savePreferences();
    ensureTajweedData().catch(() => {}).then(() => refreshView());
  }
}

function closeTajwidPopover() {
  document.querySelector('#tj-pop')?.remove();
}

function showTajwidPopover(span) {
  const rule = span.dataset.tj;
  const info = TAJWEED_RULES[rule];
  if (!info) return;
  closeTajwidPopover();
  const family = TAJWEED_FAMILIES.find(([fam]) => fam === info.fam)?.[1] ?? '';
  const pop = document.createElement('div');
  pop.id = 'tj-pop';
  pop.className = 'tj-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', info.name);
  pop.innerHTML = `<div class="tj-pop-head"><i class="tj-swatch" style="background:var(--tj-${rule})"></i><span><small>${escapeHtml(family)}</small><strong>${escapeHtml(info.name)}</strong></span><span class="tj-pop-sample" lang="ar" dir="rtl" style="color:var(--tj-${rule})">${escapeHtml(span.textContent.replace(/‍/g, ''))}</span></div><p>${escapeHtml(info.desc)}</p>`;
  document.body.append(pop);
  const rect = span.getBoundingClientRect();
  const width = pop.offsetWidth;
  const left = Math.min(Math.max(10, rect.left + rect.width / 2 - width / 2), window.innerWidth - width - 10);
  const below = rect.bottom + 10 + pop.offsetHeight < window.innerHeight - 90;
  pop.style.left = `${left}px`;
  pop.style.top = `${below ? rect.bottom + 10 : Math.max(10, rect.top - pop.offsetHeight - 10)}px`;
  pop.classList.toggle('above', !below);
}

document.addEventListener('click', (event) => {
  const focusButton = event.target.closest('[data-tj-focus]');
  if (focusButton) { setTajwidFocus(focusButton.dataset.tjFocus); return; }
  const span = preferences.tajwid ? event.target.closest('.tj[data-tj]') : null;
  if (span && !event.target.closest('#tj-pop')) {
    const family = TAJWEED_RULES[span.dataset.tj]?.fam;
    if (preferences.tajwidFocus === 'all' || preferences.tajwidFocus === family) { showTajwidPopover(span); return; }
  }
  if (!event.target.closest('#tj-pop')) closeTajwidPopover();
});
window.addEventListener('scroll', closeTajwidPopover, { passive: true });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeTajwidPopover(); });

/* ---------- Data tajwid akurat (Quran.com) ---------- */

// Kunci ayat "s:a" → kata-kata bertanda hukum tajwid. Dimuat per surah/juz saat warna tajwid aktif.
const tajweedSource = new Map();

async function ensureTajweedData() {
  if (!preferences.tajwid) return;
  let url = '';
  let probeKey = '';
  if (currentSurah) {
    url = `${API_QURAN_CDN}/verses/by_chapter/${currentSurah.nomor}?fields=text_uthmani_tajweed&per_page=300`;
    probeKey = `${currentSurah.nomor}:${currentSurah.ayat.length}`;
  } else if (currentJuzData) {
    url = `${API_QURAN_CDN}/verses/by_juz/${currentJuzData.number}?fields=text_uthmani_tajweed&per_page=1000`;
    const lastAyah = currentJuzData.arabic.at(-1);
    probeKey = `${lastAyah.surah.number}:${lastAyah.numberInSurah}`;
  }
  if (!url || tajweedSource.has(probeKey)) return;
  const result = await getJson(url);
  for (const verse of result.verses ?? []) {
    if (verse.text_uthmani_tajweed) tajweedSource.set(verse.verse_key, parseTajweedVerse(verse.text_uthmani_tajweed));
  }
}

async function ensureScriptText() {
  // Bila data tajwid gagal dimuat (mis. offline), pewarna otomatis lama dipakai sebagai cadangan.
  await ensureTajweedData().catch(() => {});
  if (preferences.script !== 'madinah') return;
  let source = null;
  let probeKey = '';
  if (currentSurah) {
    source = { chapter: currentSurah.nomor };
    probeKey = `${currentSurah.nomor}:${currentSurah.ayat.length}`;
  } else if (currentJuzData) {
    source = { juz: currentJuzData.number };
    const lastAyah = currentJuzData.arabic.at(-1);
    probeKey = `${lastAyah.surah.number}:${lastAyah.numberInSurah}`;
  }
  if (!source || madinahText.has(probeKey)) return;
  // Bila gagal (mis. offline dan belum pernah dibuka), teks Kemenag tetap dipakai.
  await loadMadinahText(source).catch(() => {});
}

function quranText(surah, ayah, kemenagText) {
  return preferences.script === 'madinah' ? (madinahText.get(`${surah}:${ayah}`) ?? kemenagText) : kemenagText;
}

function setScript(script) {
  if (preferences.script === script || !SCRIPTS.some(([value]) => value === script)) return;
  const keptPage = mushafPage?.key === mushafKey() ? mushafPage.page : null;
  preferences.script = script;
  savePreferences();
  applyScript();
  // Halaman mushaf yang sedang dibuka tetap sama setelah tulisan diganti.
  if (keptPage) mushafPage = { key: mushafKey(), page: keptPage };
  ensureScriptText().then(() => refreshView());
}

function scriptButtonsMarkup(attrs = '') {
  return SCRIPTS.map(([value, label]) => `<button type="button" data-script="${value}" ${attrs} class="${preferences.script === value ? 'selected' : ''}" aria-pressed="${preferences.script === value}">${label}</button>`).join('');
}

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
const THEME_COLORS = { light: '#f6f7f2', dark: '#17241f', sepia: '#f4ecd8' };

function resolvedTheme() {
  return preferences.theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : preferences.theme;
}

function setTheme() {
  const theme = resolvedTheme();
  // preferences.dark tetap diisi karena bagian lain (ikon, gaya) membacanya.
  preferences.dark = theme === 'dark';
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
  savePreferences();
  const button = document.querySelector('#theme-button');
  if (button) button.innerHTML = icon(preferences.dark ? 'sun' : 'moon');
  document.querySelectorAll('[data-theme-choice]').forEach((choice) => {
    const selected = choice.dataset.themeChoice === preferences.theme;
    choice.classList.toggle('selected', selected);
    choice.setAttribute('aria-pressed', String(selected));
  });
}

systemDark.addEventListener?.('change', () => { if (preferences.theme === 'system') setTheme(); });

const BOTTOM_NAV = [['home', 'home', 'Beranda'], ['surah', 'book', 'Surah'], ['juz', 'layers', 'Juz'], ['almatsurat', 'sunrise', 'Dzikir'], ['asmaulhusna', 'star', 'Asma'], ['arbain', 'note', 'Hadis']];

function shell(content, { player = false, nav = false } = {}) {
  return `<div class="app-shell ${player ? 'has-player' : ''} ${nav ? 'has-nav' : ''}">
    <header class="topbar">
      <a class="brand" href="/">${BRAND_MARK}<span class="brand-text"><span class="brand-name">Alsyams <span>Qur'an</span></span> <small class="brand-sub">Pesantren Peradaban</small></span><span class="sr-only">, beranda</span></a>
      <div class="top-actions"><button type="button" class="install-button" id="install-button" hidden title="Pasang aplikasi di perangkat ini">${icon('download')}<span>Pasang</span></button><a class="icon-button saved-link" href="/?kategori=tersimpan" aria-label="Ayat tersimpan" title="Ayat tersimpan">${icon('heart')}<span class="saved-count" ${savedCount() ? '' : 'hidden'}>${savedCount()}</span></a><button class="icon-button" id="settings-button" aria-label="Buka pengaturan" title="Pengaturan">${icon('settings')}</button><button class="icon-button" id="theme-button" aria-label="Ganti tema" title="Ganti tema">${icon(preferences.dark ? 'sun' : 'moon')}</button></div>
    </header>
    ${content}
    ${nav ? `<nav class="bottom-nav" aria-label="Navigasi utama">${BOTTOM_NAV.map(([key, iconName, label]) => `<button type="button" data-nav="${key}">${icon(iconName)}<span>${label}</span></button>`).join('')}</nav>` : ''}
    <dialog id="settings-dialog" class="settings-dialog">
      <form method="dialog" class="settings-head"><div><span class="eyebrow">PREFERENSI</span><h2>Pengaturan baca</h2></div><button class="icon-button" aria-label="Tutup pengaturan">${icon('close')}</button></form>
      <div class="setting-row setting-row-stack"><div><strong>Tema</strong><small>Sistem mengikuti tema perangkat. Sepia nyaman untuk membaca lama.</small></div><div class="segmented script-choice theme-choice" aria-label="Tema">${THEMES.map(([value, label]) => `<button type="button" data-theme-choice="${value}" class="${preferences.theme === value ? 'selected' : ''}" aria-pressed="${preferences.theme === value}">${label}</button>`).join('')}</div></div>
      <div class="setting-row"><div><strong>Tulisan Arab</strong><small>Kemenag RI: Mushaf Standar Indonesia. Madinah: Mushaf Madinah.</small></div><div class="segmented script-choice" aria-label="Tulisan Arab">${scriptButtonsMarkup()}</div></div>
      <div class="setting-row setting-row-stack setting-size"><div><strong>Ukuran huruf</strong><small>Teks Arab dan terjemahan diatur terpisah. Ikut membesar bila huruf di pengaturan HP diperbesar.</small></div>${textSizeControlsMarkup()}${textSizePreviewMarkup()}</div>
      <div class="setting-row setting-mushaf-size" hidden><div><strong>Ukuran huruf mushaf</strong><small>A− dan A: 15 baris persis mushaf cetak</small></div><div class="segmented" aria-label="Ukuran huruf mushaf"><button data-size="small" title="Kecil">A</button><button data-size="medium" title="Sedang">A</button><button data-size="large" title="Besar">A</button><button data-size="xlarge" title="Sangat besar">A</button></div></div>
      <label class="setting-row"><span><strong>Warna tajwid</strong><small>Panduan visual dasar</small></span><input type="checkbox" data-pref="tajwid"></label>
      <label class="setting-row"><span><strong>Transliterasi Latin</strong></span><input type="checkbox" data-pref="latin"></label>
      <label class="setting-row"><span><strong>Terjemahan Indonesia</strong></span><input type="checkbox" data-pref="indonesia"></label>
      <label class="setting-row"><span><strong>Terjemahan Inggris</strong><small>Pickthall</small></span><input type="checkbox" data-pref="english"></label>
      <div class="setting-row"><div><strong>Audio offline</strong><small id="offline-total">Unduh per surah/juz lewat tombol Alat saat membaca</small></div><button type="button" class="text-button danger" id="offline-clear" hidden>${icon('trash')}Hapus semua</button></div>
      <p class="settings-note">Warna tajwid adalah bantuan belajar dasar, bukan pengganti bimbingan guru.</p>
      <section class="data-settings" aria-labelledby="data-settings-title">
        <span class="eyebrow" id="data-settings-title">DATA &amp; PRIVASI</span>
        <p class="data-privacy">${icon('lock')}<span>Penanda, progres, hafalan, dan catatan hanya tersimpan di perangkat ini. Tanpa akun dan tanpa pelacak; data ini tidak dikirim ke mana pun. <button type="button" class="text-button inline-link" data-info-open="privacy">Kebijakan privasi</button></span></p>
        <p class="data-summary" id="data-summary"></p>
        <div class="data-actions">
          <button type="button" class="data-action" data-backup-export>${icon('download')}<span><strong>Cadangkan</strong><small>Simpan semua data ke satu file</small></span></button>
          <button type="button" class="data-action" data-backup-import>${icon('upload')}<span><strong>Pulihkan</strong><small>Dari file cadangan</small></span></button>
        </div>
        <input type="file" id="backup-file" accept="application/json,.json" hidden>
        <button type="button" class="text-button danger data-clear" data-data-clear>${icon('trash')}Hapus semua data</button>
      </section>
      <section class="about-app" aria-labelledby="about-title">
        <span class="eyebrow" id="about-title">TENTANG APLIKASI</span>
        <p class="about-name"><strong>Alsyams Qur'an</strong> <small>versi ${APP_VERSION}</small></p>
        <p>Dibuat oleh <strong>Muhamad Ruslanudin</strong> untuk Pesantren Peradaban.</p>
        <p class="about-note">Menemukan kesalahan teks, terjemahan, atau kendala aplikasi? Silakan hubungi:</p>
        <div class="about-contacts">
          <a class="about-contact" href="https://wa.me/6285317049024" target="_blank" rel="noopener">${icon('chat')}<span><strong>WhatsApp</strong><small>0853-1704-9024</small></span></a>
          <a class="about-contact" href="mailto:ruslanudinm@gmail.com">${icon('mail')}<span><strong>Email</strong><small>ruslanudinm@gmail.com</small></span></a>
        </div>
        <p class="about-credits">Sumber: teks &amp; terjemahan EQuran.id · tata letak mushaf, data hukum tajwid &amp; audio sinkron QuranCDN (Quran.com) · terjemahan Inggris AlQuran Cloud · audio anak EveryAyah. Huruf: LPMQ Isep Misbah (Lajnah Pentashihan Mushaf Al-Qur'an, Kemenag RI), KFGQPC Hafs, dan kaligrafi nama surah dari Quran.com (Quran Foundation). Teks Kemenag mengikuti Rasm Usmani Mushaf Standar Indonesia.</p>
        <div class="about-links">
          <button type="button" class="data-action" data-info-open="sources">${icon('book')}<span><strong>Sumber &amp; data</strong><small>Lisensi, versi data, dan status offline</small></span></button>
          <button type="button" class="data-action" data-info-open="privacy">${icon('lock')}<span><strong>Kebijakan privasi</strong><small>Apa yang disimpan dan dikirim</small></span></button>
        </div>
      </section>
    </dialog>
    <dialog id="data-dialog" class="settings-dialog data-dialog" aria-labelledby="data-dialog-title"></dialog>
    <dialog id="install-dialog" class="settings-dialog install-dialog">
      <form method="dialog" class="settings-head"><div><span class="eyebrow">PASANG APLIKASI</span><h2>Tambahkan ke layar utama</h2></div><button class="icon-button" aria-label="Tutup panduan">${icon('close')}</button></form>
      <div class="install-body"></div>
    </dialog>
    <dialog id="save-dialog" class="settings-dialog save-dialog">
      <form method="dialog" class="settings-head"><div><span class="eyebrow">SIMPAN AYAT</span><h2>Simpan ke koleksi</h2></div><button class="icon-button" aria-label="Tutup">${icon('close')}</button></form>
      <div class="save-body"></div>
    </dialog>
    <div class="toast" role="status" aria-live="polite"></div>
  </div>`;
}

function readerSkeleton(message) {
  const verse = '<div class="sk-verse"><div class="sk sk-arabic"></div><div class="sk sk-arabic short"></div><div class="sk sk-line" style="width:92%"></div><div class="sk sk-line" style="width:70%"></div></div>';
  return `<main class="reader-page reader-skeleton" aria-busy="true">
    <div class="sk sk-line" style="width:22%;margin-top:22px"></div>
    <div class="sk sk-title"></div>
    <div class="sk sk-line" style="width:34%"></div>
    <p class="skeleton-status" role="status">${escapeHtml(message)}</p>
    ${verse}${verse}${verse}
  </main>`;
}

function surahListSkeleton() {
  const card = '<div class="surah-card skeleton-card" aria-hidden="true"><span class="sk sk-circle"></span><span class="sk-stack"><span class="sk sk-line" style="width:55%"></span><span class="sk sk-line" style="width:35%"></span></span><span class="sk sk-word"></span></div>';
  return card.repeat(10);
}

function saveLastSurahRead(entry) {
  localStorage.setItem('nurquran-last-read', JSON.stringify({ ...entry, at: Date.now() }));
}

function saveLastJuzRead(juzNumber, index) {
  const ayah = currentJuzData?.arabic[index];
  if (!ayah) return;
  localStorage.setItem('nurquran-last-juz', JSON.stringify({
    juz: juzNumber, index, surahName: ayah.surahName, ayah: ayah.numberInSurah, at: Date.now(),
  }));
}

// Penanda bacaan terakhir hanya diubah lewat tombol; notifikasinya memberi pilihan "Batalkan".
const LAST_READ_KEYS = ['nurquran-last-read', 'nurquran-last-juz'];
function setLastReadWithUndo(save, message) {
  const before = LAST_READ_KEYS.map((key) => localStorage.getItem(key));
  save();
  refreshLastReadMarks();
  navigator.vibrate?.(12);
  showToast(message, {
    label: 'Batalkan',
    run: () => {
      LAST_READ_KEYS.forEach((key, i) => (before[i] === null ? localStorage.removeItem(key) : localStorage.setItem(key, before[i])));
      refreshLastReadMarks();
      showToast('Penanda sebelumnya dikembalikan');
    },
  });
}

// Menyamakan sorotan "Terakhir dibaca" di layar dengan penanda yang tersimpan.
function refreshLastReadMarks() {
  let node = null;
  let key = '';
  if (currentSurah) {
    const ayah = lastReadAyahOfCurrentSurah();
    if (ayah) {
      node = verseNode(ayah);
      key = `${currentSurah.nomor}:${ayah}`;
    }
  } else if (currentJuzData) {
    const index = lastReadIndexOfCurrentJuz();
    if (index !== null && index !== undefined) {
      node = document.querySelector(`.juz-verse[data-juz-ayah="${index}"]`);
      key = juzAyahKey(index);
    }
  }
  markLastRead(node);
  const book = document.querySelector('.mushaf-book');
  if (!book) return;
  book.querySelectorAll('.last-read').forEach((item) => item.classList.remove('last-read'));
  if (key) book.querySelectorAll(`[data-key="${key}"]`).forEach((item) => item.classList.add('last-read'));
}

// Posisi "Lanjutkan baca" tersimpan otomatis dari bagian yang benar-benar dilihat (bukan dari ketukan),
// terpisah dari penanda bacaan terakhir yang hanya diubah pengguna.
const RESUME_KEY = 'nurquran-resume';
const RESUME_DWELL_MS = 4000;
let resumeTimer = null;

function saveResumeSurah(number, name, ayah) {
  localStorage.setItem(RESUME_KEY, JSON.stringify({ kind: 'surah', number, name, ayah, at: Date.now() }));
}

function saveResumeJuz(juz, index) {
  const ayah = currentJuzData?.arabic[index];
  if (!ayah) return;
  localStorage.setItem(RESUME_KEY, JSON.stringify({
    kind: 'juz', juz, index, surahName: ayah.surahName, ayah: ayah.numberInSurah, at: Date.now(),
  }));
}

function resumeAyahOfCurrentSurah() {
  const resume = readJson(RESUME_KEY, {});
  return currentSurah && resume.kind === 'surah' && resume.number === currentSurah.nomor ? resume.ayah : null;
}

function resumeIndexOfJuz(number) {
  const resume = readJson(RESUME_KEY, {});
  return resume.kind === 'juz' && resume.juz === number && Number.isInteger(resume.index) ? resume.index : null;
}

// Ayat di tengah layar pada mode teks dicatat setelah layar diam beberapa detik. Patokannya tengah layar
// karena saat dibuka kembali ayat itu juga ditaruh di tengah, sehingga posisinya tidak bergeser.
function scheduleResumeSave() {
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => {
    if (document.querySelector('.mushaf-book') || document.hidden) return;
    const verses = document.querySelectorAll('.verse-list .verse[data-ayah], .verse-list .juz-verse[data-juz-ayah]');
    const top = [...verses].find((node) => node.getBoundingClientRect().bottom > window.innerHeight / 2);
    if (!top || top.getBoundingClientRect().top > window.innerHeight) return;
    if (currentSurah && top.dataset.ayah) saveResumeSurah(currentSurah.nomor, currentSurah.namaLatin, Number(top.dataset.ayah));
    else if (currentJuzData && top.dataset.juzAyah) saveResumeJuz(currentJuzData.number, Number(top.dataset.juzAyah));
  }, RESUME_DWELL_MS);
}

window.addEventListener('scroll', () => {
  if (currentSurah || currentJuzData) scheduleResumeSave();
}, { passive: true });

function lastReadAyahOfCurrentSurah() {
  const last = readJson('nurquran-last-read', {});
  return currentSurah && last.number === currentSurah.nomor ? last.ayah : null;
}

function lastReadIndexOfCurrentJuz() {
  const last = readJson('nurquran-last-juz', {});
  return currentJuzData && last.juz === currentJuzData.number ? last.index : null;
}

function continueLinkMarkup(lastSurah) {
  const lastJuz = readJson('nurquran-last-juz', null);
  const resume = readJson(RESUME_KEY, null);
  const link = (href, text) => `<a class="continue-link" href="${href}"><span class="continue-icon">${icon('arrowUpRight')}</span><span><small>LANJUTKAN BACA</small><strong>${text}</strong></span></a>`;
  // Utamakan posisi baca otomatis bila lebih baru daripada penanda mana pun.
  const newestMark = Math.max(lastSurah?.at ?? 0, lastJuz?.at ?? 0);
  if (resume?.kind && (resume.at ?? 0) >= newestMark) {
    if (resume.kind === 'juz' && resume.juz) return link(`/?juz=${resume.juz}`, `Juz ${resume.juz} · ${escapeHtml(resume.surahName ?? '')} ayat ${resume.ayah}`);
    if (resume.kind === 'surah' && resume.number) return link(`/?nomor=${resume.number}`, `${escapeHtml(resume.name ?? '')} · Ayat ${resume.ayah}`);
  }
  const useJuz = lastJuz?.juz && (!lastSurah?.number || (lastJuz.at ?? 0) > (lastSurah.at ?? 0));
  if (useJuz) return link(`/?juz=${lastJuz.juz}`, `Juz ${lastJuz.juz} · ${escapeHtml(lastJuz.surahName)} ayat ${lastJuz.ayah}`);
  if (!lastSurah?.number) return '';
  return link(`/?nomor=${lastSurah.number}`, `${escapeHtml(lastSurah.name)} · Ayat ${lastSurah.ayah}`);
}

// Ayat hari ini: berganti setiap hari dari daftar ayat pendek (surah kecil agar data yang dimuat ringan).
const DAILY_AYAHS = [[94, 5], [94, 6], [13, 28], [93, 5], [16, 128], [29, 69], [21, 87], [55, 13], [40, 60], [14, 7], [64, 11], [65, 3], [20, 114], [39, 53]];

function dailyAyahRef() {
  return DAILY_AYAHS[dailyIndex(DAILY_AYAHS.length)];
}

// Salam Arab lalu sapaan sesuai waktu.
function greetingMarkup() {
  const hour = new Date().getHours();
  const [greeting, iconName] = hour >= 4 && hour < 11 ? ['Selamat pagi', 'sunrise']
    : hour >= 11 && hour < 15 ? ['Selamat siang', 'sun']
      : hour >= 15 && hour < 18 ? ['Selamat sore', 'sunset'] : ['Selamat malam', 'moon'];
  return `<p class="intro-salam" lang="ar" dir="rtl" aria-label="Assalamu’alaikum warahmatullahi wabarakatuh">السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ</p>
    <div class="intro-greeting">${icon(iconName)}<span>${greeting}, Sahabat Peradaban</span></div>`;
}

// Tanggal Hijriah Indonesia (hisab kriteria MABIMS/Kemenag, lihat hijri-calendar.js). Kosong bila tidak dapat dihitung.
// Menjalankan pekerjaan yang tidak mendesak setelah halaman pertama tergambar dan browser senggang.
function afterFirstPaint(task) {
  requestAnimationFrame(() => setTimeout(() => {
    if (window.requestIdleCallback) requestIdleCallback(task, { timeout: 1500 });
    else setTimeout(task, 150);
  }, 0));
}

// Modul hisab memuat pustaka astronomi yang besar: dimuat setelah beranda tampil, lalu labelnya diisi.
let hijriLabelCache = { day: -1, label: '' };
async function hijriDateLabel() {
  const { indonesianHijriDate, wibDayNumber } = await import('./hijri-calendar.js');
  const now = new Date();
  const day = wibDayNumber(now);
  if (hijriLabelCache.day === day) return hijriLabelCache.label;
  let label = '';
  try {
    const hijri = indonesianHijriDate(now);
    if (hijri) label = `${hijri.day} ${hijri.monthName} ${hijri.year} H`;
  } catch { /* Biarkan kosong. */ }
  hijriLabelCache = { day, label };
  return label;
}

function fillHijriDate() {
  const slot = document.querySelector('[data-hijri-date]');
  if (!slot) return;
  const fill = (label) => { if (slot.isConnected) slot.textContent = label; };
  if (hijriLabelCache.label) fill(hijriLabelCache.label);
  afterFirstPaint(() => hijriDateLabel().then(fill).catch(() => {}));
}

function dailyAyahMarkup() {
  const date = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  return `<aside class="daily-ayah" aria-label="Ayat hari ini">
    <div class="daily-head"><span class="eyebrow">AYAT HARI INI</span><span class="daily-date"><span>${escapeHtml(date)}</span><small data-hijri-date></small></span></div>
    <div class="daily-body" aria-busy="true"><span class="sk sk-arabic"></span><span class="sk sk-arabic short"></span><span class="sk sk-line"></span><span class="sk sk-line" style="width:70%"></span></div>
  </aside>`;
}

function loadDailyAyah() {
  const body = document.querySelector('.daily-body');
  if (!body) return;
  const [surahNumber, ayahNumber] = dailyAyahRef();
  getJson(`${API_ID}/surat/${surahNumber}`).then(({ data }) => {
    const verse = data?.ayat?.[ayahNumber - 1];
    if (!body.isConnected || !verse) return;
    body.removeAttribute('aria-busy');
    body.innerHTML = `<p class="daily-arabic" lang="ar" dir="rtl">${escapeHtml(verse.teksArab)}</p>
      <p class="daily-translation">${escapeHtml(verse.teksIndonesia)}</p>
      <div class="daily-foot"><span>QS. ${escapeHtml(data.namaLatin)} (${surahNumber}): ${ayahNumber}</span><a class="daily-link" href="/?nomor=${surahNumber}">Baca surah${icon('chevronRight')}</a></div>`;
  }).catch(() => {
    if (!body.isConnected) return;
    body.removeAttribute('aria-busy');
    body.innerHTML = '<p class="daily-translation">Ayat hari ini akan tampil saat terhubung ke internet.</p>';
  });
}

// Sebelum modul jadwal dimuat: kerangka tampil bila nanti ada jadwal atau deteksi lokasi otomatis,
// agar tinggi kartu tidak melompat saat isinya datang.
function prayerSkeletonFirst() {
  try {
    return Boolean(localStorage.getItem('nurquran-prayer-location')) || !localStorage.getItem('nurquran-prayer-location-off');
  } catch { return false; }
}

function prayerTimesMarkup() {
  return `<section class="prayer-times" id="prayer-times" aria-labelledby="prayer-title">
    <div class="prayer-heading">
      <div><span class="eyebrow">JADWAL HARIAN</span><h2 id="prayer-title">Jadwal shalat</h2></div>
      <div class="prayer-heading-side">
        <p class="prayer-chip">${icon('mapPin')}<span id="prayer-location-status" aria-live="polite">Lokasi belum aktif</span></p>
        <details class="prayer-menu">
          <summary class="prayer-menu-toggle" aria-label="Pengaturan lokasi">${icon('dots')}</summary>
          <div class="prayer-menu-list">
            <button type="button" data-prayer-gps>Perbarui lokasi</button>
            <button type="button" data-prayer-name hidden>Cari nama daerah</button>
            <button type="button" class="danger" data-prayer-clear hidden>Hapus lokasi</button>
          </div>
        </details>
      </div>
    </div>
    <div class="prayer-schedule" id="prayer-schedule" aria-live="off">${prayerSkeletonFirst()
      ? `<div class="prayer-skeleton" role="status" aria-label="Menghitung jadwal shalat"><div class="prayer-skeleton-hero"></div><div class="prayer-skeleton-grid">${'<i></i>'.repeat(7)}</div></div>`
      : ''}</div>
    <div class="prayer-reminders" id="prayer-reminders" hidden>
      <span class="prayer-reminder-icon">${icon('bell')}</span>
      <span data-prayer-reminder-status role="status" aria-live="polite">Pengingat hanya berjalan saat aplikasi terbuka.</span>
      <button type="button" class="prayer-button" data-prayer-reminder>Aktifkan pengingat</button>
    </div>
    <details class="prayer-about"><summary>Tentang perhitungan &amp; privasi</summary><p class="prayer-method-note">Perhitungan lokal dengan kriteria Kemenag Indonesia. Waktu dapat sedikit berbeda dari jadwal resmi setempat; ikuti jadwal masjid/Kemenag. Koordinat hanya dikirim untuk mencari nama wilayah saat Anda menekan “Cari nama daerah”; koordinat dan hasil disimpan di perangkat. Nama wilayah memakai <a href="https://nominatim.openstreetmap.org/" target="_blank" rel="noopener">OpenStreetMap Nominatim</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>. Pengingat tidak berjalan saat aplikasi ditutup.</p></details>
  </section>`;
}

function renderIndex() {
  const last = readJson('nurquran-last-read', null);
  const requestedCatalog = new URLSearchParams(location.search).get('kategori');
  const hasCatalog = ['surah', 'juz', 'tersimpan', 'asmaulhusna', 'almatsurat', 'arbain', 'mutabaah'].includes(requestedCatalog);
  const activeCatalog = hasCatalog ? requestedCatalog : 'surah';
  const savedTotal = savedCount();
  // data-view hanya berpengaruh di HP: 'home' menampilkan beranda, 'catalog' menampilkan daftar pilihan.
  app.innerHTML = shell(`<main class="index-layout" data-view="${hasCatalog ? 'catalog' : 'home'}">
    <section class="index-intro"><div class="intro-copy"><span class="eyebrow"><span class="eyebrow-lead">AL-QUR'AN DIGITAL · </span>PESANTREN PERADABAN</span>${greetingMarkup()}<h1>Terangi harimu<br>dengan <em>Al-Qur'an.</em></h1><p>Baca, dengarkan, dan hafalkan Al-Qur'an. Ringan, nyaman, dan tetap bisa dibuka offline.</p>
      <div class="intro-actions">${continueLinkMarkup(last) || '<a class="continue-link" href="/?nomor=1"><span class="continue-icon">' + icon('arrowUpRight') + '</span><span><small>MULAI MEMBACA</small><strong>Al-Fatihah</strong></span></a>'}<button type="button" class="intro-search">${icon('search')}<span>Cari surah atau ayat</span></button></div>
      <dl class="intro-stats"><div><dt>114</dt><dd>Surah</dd></div><div><dt>30</dt><dd>Juz</dd></div><div><dt>6.236</dt><dd>Ayat</dd></div></dl>
    </div>${dailyAyahMarkup()}</section>
    ${prayerTimesMarkup()}
    <section class="quick-access" aria-label="Akses cepat"><span class="eyebrow">AKSES CEPAT</span><div class="quick-list">${QUICK_ACCESS.map((item) => `<a class="quick-chip" href="${item.href}"><span lang="ar" dir="rtl">${item.arabic}</span><strong>${item.name}</strong></a>`).join('')}</div></section>
    ${asmaTodayMarkup()}
    <section class="progress-card" id="progress-card" aria-label="Progres tilawah">${progressCardMarkup()}</section>
    ${mutabaahHomeMarkup()}
    <nav class="catalog-tabs" aria-label="Pilih daftar bacaan"><div class="catalog-tabs-track">
      <button type="button" class="catalog-tab ${activeCatalog === 'surah' ? 'active' : ''}" data-catalog-tab="surah" aria-pressed="${activeCatalog === 'surah'}">${icon('book')}Daftar surah</button>
      <button type="button" class="catalog-tab ${activeCatalog === 'juz' ? 'active' : ''}" data-catalog-tab="juz" aria-pressed="${activeCatalog === 'juz'}">${icon('layers')}Daftar juz</button>
      <button type="button" class="catalog-tab ${activeCatalog === 'tersimpan' ? 'active' : ''}" data-catalog-tab="tersimpan" aria-pressed="${activeCatalog === 'tersimpan'}">${icon('bookmark')}Tersimpan <span id="saved-tab-count">${savedTotal ? `(${savedTotal})` : ''}</span></button>
      <button type="button" class="catalog-tab ${activeCatalog === 'asmaulhusna' ? 'active' : ''}" data-catalog-tab="asmaulhusna" aria-pressed="${activeCatalog === 'asmaulhusna'}">${icon('star')}Asmaul Husna</button>
      <button type="button" class="catalog-tab ${activeCatalog === 'almatsurat' ? 'active' : ''}" data-catalog-tab="almatsurat" aria-pressed="${activeCatalog === 'almatsurat'}">${icon('sunrise')}Al-Ma’tsurat</button>
      <button type="button" class="catalog-tab ${activeCatalog === 'arbain' ? 'active' : ''}" data-catalog-tab="arbain" aria-pressed="${activeCatalog === 'arbain'}">${icon('book')}Arba’in Nawawi</button>
      <button type="button" class="catalog-tab ${activeCatalog === 'mutabaah' ? 'active' : ''}" data-catalog-tab="mutabaah" aria-pressed="${activeCatalog === 'mutabaah'}">${icon('checklist')}Mutabaah</button>
    </div></nav>
    <section class="surah-section" id="surah-catalog" ${activeCatalog === 'surah' ? '' : 'hidden'}><div class="section-heading"><div><span class="eyebrow">INDEKS SURAH</span><h2>Daftar surah <span class="count-badge" id="surah-count"></span></h2></div></div>
      <div class="catalog-toolbar"><label class="search-box">${icon('search')}<input id="surah-search" type="search" placeholder="Cari surah, kata dalam ayat, atau 2:255" aria-label="Cari surah, kata dalam ayat terjemahan atau Arab, atau nomor surah:ayat" autocomplete="off" enterkeyhint="search"><kbd>/</kbd></label>
        <div class="filter-row" role="group" aria-label="Tempat turun"><button class="filter active" data-filter="all">Semua</button><button class="filter" data-filter="mekah">Makkiyah</button><button class="filter" data-filter="madinah">Madaniyah</button></div></div>
      <div class="surah-grid" id="surah-grid" aria-busy="true">${surahListSkeleton()}</div>
      <section class="verse-results" id="verse-results" aria-live="polite" hidden></section>
    </section>
    <section class="surah-section juz-catalog" id="juz-catalog" ${activeCatalog === 'juz' ? '' : 'hidden'}><div class="section-heading"><div><span class="eyebrow">INDEKS JUZ</span><h2>Daftar juz <span class="count-badge">30</span></h2></div></div>
      <div class="juz-grid" id="juz-grid">${juzCardsMarkup()}</div>
    </section>
    <section class="surah-section saved-catalog" id="saved-catalog" ${activeCatalog === 'tersimpan' ? '' : 'hidden'}><div class="section-heading"><div><span class="eyebrow">AYAT TERSIMPAN</span><h2>Koleksi saya</h2></div><p class="data-note">Tersimpan di perangkat ini</p></div>
      <div class="filter-row saved-filters" id="saved-filters" role="group" aria-label="Pilih koleksi"></div>
      <div id="saved-list"></div>
    </section>
    <section class="surah-section asma-catalog" id="asmaulhusna-catalog" ${activeCatalog === 'asmaulhusna' ? '' : 'hidden'}><div class="section-heading"><div><span class="eyebrow">99 NAMA ALLAH</span><h2>Asmaul Husna <span class="count-badge">99</span></h2></div></div>
      <div class="almatsurat-progress asma-progress" id="asma-progress" role="status" aria-live="off">
        <div class="almatsurat-progress-text"><strong data-asma-hafal-count></strong><span>Hafalan</span></div>
        <div class="almatsurat-progress-bar"><i></i></div>
      </div>
      <div class="catalog-toolbar asma-toolbar">
        <label class="search-box">${icon('search')}<input id="asma-search" type="search" placeholder="Cari nama, arti, atau nomor" aria-label="Cari Asmaul Husna berdasarkan nama, tulisan Arab, arti, atau nomor" autocomplete="off"></label>
        <div class="filter-row" role="group" aria-label="Saring hafalan">${[['all', 'Semua'], ['belum', 'Belum hafal'], ['hafal', 'Sudah hafal']].map(([value, label]) => `<button type="button" class="filter ${asmaFilter === value ? 'active' : ''}" data-asma-filter="${value}" aria-pressed="${asmaFilter === value}">${label}</button>`).join('')}</div>
        <label class="asma-mode-toggle"><input type="checkbox" id="asma-hafalan-mode" ${preferences.asmaHafalanMode ? 'checked' : ''}><span><strong>Mode hafalan</strong><small>Arti disembunyikan; ketuk kartu untuk membuka</small></span></label>
      </div>
      <div class="asma-grid${preferences.asmaHafalanMode ? ' hafalan' : ''}" id="asma-grid" aria-live="polite"></div>
      <p class="asma-source">Transliterasi dan arti dari <a href="https://github.com/haikelz/asmaul-husna-api" target="_blank" rel="noopener">Asmaul Husna API</a>, tersimpan di dalam aplikasi sehingga bisa dibuka offline.</p>
      ${asmaDetailMarkup()}
    </section>
    <section class="surah-section almatsurat-catalog" id="almatsurat-catalog" ${activeCatalog === 'almatsurat' ? '' : 'hidden'}>
      <div class="section-heading"><div><span class="eyebrow">DZIKIR PAGI & PETANG</span><h2>Al-Ma’tsurat</h2></div></div>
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
      ${almatsuratSheetMarkup()}
    </section>
    <section class="surah-section arbain-catalog" id="arbain-catalog" ${activeCatalog === 'arbain' ? '' : 'hidden'}>
      <div class="section-heading"><div><span class="eyebrow">HADIS PILIHAN IMAM AN-NAWAWI</span><h2>Arba’in Nawawi <span class="count-badge">42</span></h2></div></div>
      ${arbainWeekMarkup()}
      <div class="almatsurat-progress asma-progress" id="arbain-progress" role="status" aria-live="off">
        <div class="almatsurat-progress-text"><strong data-arbain-done></strong><span>Hafalan</span></div>
        <div class="almatsurat-progress-bar"><i></i></div>
      </div>
      <div class="catalog-toolbar asma-toolbar">
        <label class="search-box">${icon('search')}<input id="arbain-search" type="search" placeholder="Cari judul, perawi, kata, atau nomor" aria-label="Cari hadis berdasarkan judul, perawi, isi, atau nomor" autocomplete="off"></label>
        <div class="filter-row" role="group" aria-label="Saring hafalan">${[['all', 'Semua'], ['belum', 'Belum hafal'], ['hafal', 'Sudah hafal']].map(([value, label]) => `<button type="button" class="filter ${arbainFilter === value ? 'active' : ''}" data-arbain-filter="${value}" aria-pressed="${arbainFilter === value}">${label}</button>`).join('')}</div>
        <label class="asma-mode-toggle"><input type="checkbox" id="arbain-hafalan-mode" ${preferences.arbainHafalanMode ? 'checked' : ''}><span><strong>Mode hafalan</strong><small>Teks Arab disamarkan saat membaca; ketuk untuk membuka</small></span></label>
      </div>
      <div class="arbain-list" id="arbain-list"></div>
      <p class="almatsurat-source">Al-Arba‘in An-Nawawiyyah karya Imam An-Nawawi (w. 676 H). Teks Arab dari dataset terbuka hadith-api (edisi ara-nawawi); judul, terjemahan Indonesia, dan keterangan sumber disusun untuk aplikasi ini.</p>
      ${arbainReaderMarkup()}
    </section>
    <section class="surah-section mutabaah-catalog" id="mutabaah-catalog" ${activeCatalog === 'mutabaah' ? '' : 'hidden'}>
      <div class="section-heading"><div><span class="eyebrow">CATATAN AMALAN HARIAN</span><h2>Mutabaah Yaumiyah</h2></div><p class="data-note">Tersimpan di perangkat ini</p></div>
      <div id="mutabaah-root" class="mutabaah-root"><p class="mutabaah-small">Memuat…</p></div>
    </section>
  </main>`, { nav: true });
  bindShell();
  bindSavedCatalog();
  bindProgressCard();
  bindPrayerTimes();
  bindAlmatsuratControls();
  if (activeCatalog === 'tersimpan') {
    drawSavedCatalog();
    requestAnimationFrame(() => document.querySelector('.catalog-tabs')?.scrollIntoView({ block: 'start' }));
  }
  if (activeCatalog === 'asmaulhusna') loadAsmaulHusna();
  if (activeCatalog === 'almatsurat') drawAlmatsurat({ resume: true });
  bindArbain();
  if (activeCatalog === 'arbain') drawArbain();
  if (activeCatalog === 'mutabaah') openMutabaah();
  loadDailyAyah();
  fillHijriDate();
  // Salam Arab tampil sebesar mungkin dalam satu baris: bila melebihi lebar hero, hurufnya dikecilkan seperlunya.
  const fitSalam = () => {
    const salam = document.querySelector('.intro-salam');
    if (!salam) return;
    salam.style.fontSize = '';
    if (salam.scrollWidth > salam.clientWidth) {
      const size = parseFloat(getComputedStyle(salam).fontSize);
      salam.style.fontSize = `${Math.floor(size * (salam.clientWidth / salam.scrollWidth) * 10) / 10}px`;
    }
  };
  fitSalam();
  document.fonts?.ready.then(fitSalam);
  const onResize = () => {
    if (document.querySelector('.intro-salam')) fitSalam();
    else window.removeEventListener('resize', onResize);
  };
  window.addEventListener('resize', onResize);
  const main = document.querySelector('.index-layout');
  const syncBottomNav = () => {
    const current = main.dataset.view === 'home' ? 'home' : document.querySelector('.catalog-tab.active')?.dataset.catalogTab;
    document.querySelectorAll('[data-nav]').forEach((button) => {
      const selected = button.dataset.nav === current;
      button.classList.toggle('active', selected);
      if (selected) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  };
  syncBottomNav();
  document.querySelectorAll('[data-nav]').forEach((button) => button.addEventListener('click', () => {
    if (button.dataset.nav === 'home') {
      main.dataset.view = 'home';
      fitSalam();
      const url = new URL(location.href);
      ['kategori', 'versi', 'waktu'].forEach((key) => url.searchParams.delete(key));
      history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
      syncBottomNav();
    } else {
      main.dataset.view = 'catalog';
      document.querySelector(`[data-catalog-tab="${button.dataset.nav}"]`)?.click();
    }
    window.scrollTo(0, 0);
  }));
  document.querySelector('.intro-search')?.addEventListener('click', () => {
    main.dataset.view = 'catalog';
    document.querySelector('[data-catalog-tab="surah"]')?.click();
    const search = document.querySelector('#surah-search');
    search?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    search?.focus({ preventScroll: true });
  });
  // Di HP tab berupa satu baris yang bisa digeser: pastikan tab aktif terlihat tanpa menggulir halaman.
  const revealTab = (tab, smooth = false) => {
    const track = tab?.closest('.catalog-tabs-track');
    if (!track) return;
    const offset = tab.getBoundingClientRect().left - track.getBoundingClientRect().left - 24;
    track.scrollBy({ left: offset, behavior: smooth ? 'smooth' : 'auto' });
  };
  revealTab(document.querySelector('.catalog-tab.active'));
  document.querySelectorAll('[data-catalog-tab]').forEach((button) => button.addEventListener('click', () => {
    const catalog = button.dataset.catalogTab;
    revealTab(button, true);
    // Bila tab sedang menempel di atas, kembalikan ke awal daftar agar daftar baru tidak terbuka di tengah.
    const tabs = button.closest('.catalog-tabs');
    const wasStuck = tabs.offsetParent !== null && tabs.getBoundingClientRect().top <= 1;
    requestAnimationFrame(() => { if (wasStuck) tabs.scrollIntoView({ block: 'start' }); });
    document.querySelector('#surah-catalog').hidden = catalog !== 'surah';
    document.querySelector('#juz-catalog').hidden = catalog !== 'juz';
    document.querySelector('#saved-catalog').hidden = catalog !== 'tersimpan';
    document.querySelector('#asmaulhusna-catalog').hidden = catalog !== 'asmaulhusna';
    document.querySelector('#almatsurat-catalog').hidden = catalog !== 'almatsurat';
    document.querySelector('#arbain-catalog').hidden = catalog !== 'arbain';
    document.querySelector('#mutabaah-catalog').hidden = catalog !== 'mutabaah';
    if (catalog === 'arbain') drawArbain();
    if (catalog === 'mutabaah') openMutabaah();
    if (catalog === 'tersimpan') drawSavedCatalog();
    if (catalog === 'asmaulhusna') loadAsmaulHusna();
    if (catalog === 'almatsurat') drawAlmatsurat({ resume: true });
    document.querySelectorAll('[data-catalog-tab]').forEach((tab) => {
      const selected = tab === button;
      tab.classList.toggle('active', selected);
      tab.setAttribute('aria-pressed', String(selected));
    });
    syncBottomNav();
    const url = new URL(location.href);
    url.searchParams.set('kategori', catalog);
    if (catalog !== 'almatsurat') {
      url.searchParams.delete('versi');
      url.searchParams.delete('waktu');
    } else {
      url.searchParams.set('versi', almatsuratVersion);
      if (almatsuratPeriodChosen) url.searchParams.set('waktu', almatsuratPeriod);
      else url.searchParams.delete('waktu');
    }
    history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  }));
  if (requestedJuz > 0 && requestedJuz < 31) {
    const number = requestedJuz;
    requestedJuz = 0;
    renderJuz(number);
  } else {
    loadSurahList();
  }
}

/* ---------- Mutabaah Yaumiyah (tampilan di mutabaah-view.js, dimuat saat tab dibuka) ---------- */

let mutabaahModule = null;
function openMutabaah() {
  const root = document.querySelector('#mutabaah-root');
  if (!root) return;
  mutabaahModule ??= import('./mutabaah-view.js');
  mutabaahModule.then((module) => module.mountMutabaah(root, { showToast, onChange: refreshMutabaahReminder })).catch(() => {
    mutabaahModule = null;
    root.innerHTML = '<p class="mutabaah-small">Mutabaah belum dapat dibuka. Periksa koneksi, lalu coba lagi.</p>';
  });
}

function mutabaahHomeMarkup() {
  const state = loadMutabaah();
  const today = localDayString(new Date());
  const score = state.role ? mutabaahDayScore(state, today) : null;
  // Pengingat: sudah memakai mutabaah, tapi hari ini belum ada isian.
  if (mutabaahNeedsReminder(state, today)) {
    return `<a class="mutabaah-home is-reminder" href="/?kategori=mutabaah">
      <span class="mutabaah-home-ring">${icon('bell')}</span>
      <span><span class="eyebrow">PENGINGAT MUTABAAH</span><strong>Mutabaah hari ini belum diisi</strong><small>Catat amalan sebelum tidur, walaupun sedikit</small></span>
      <span class="mutabaah-home-cta">Isi sekarang${icon('chevronRight')}</span>
    </a>`;
  }
  const text = !score ? 'Catat shalat, tilawah, dan dzikir harian' : `${score.done} dari ${score.total} amalan mencapai target`;
  return `<a class="mutabaah-home" href="/?kategori=mutabaah" style="--p:${score?.percent ?? 0}">
    <span class="mutabaah-home-ring">${score ? `<b>${score.percent}%</b>` : icon('checklist')}</span>
    <span><span class="eyebrow">MUTABAAH YAUMIYAH</span><strong>${text}</strong></span>
    ${icon('chevronRight')}
  </a>`;
}

// Tanda di ikon aplikasi (Badging API) untuk aplikasi yang dipasang: muncul bila mutabaah hari ini belum
// diisi, hilang setelah diisi. Hanya diperbarui saat aplikasi terbuka (tanpa server dan tanpa push).
function syncMutabaahBadge() {
  if (!('setAppBadge' in navigator)) return;
  let show = false;
  try { show = mutabaahNeedsReminder(loadMutabaah(), localDayString(new Date())); } catch { /* anggap tidak perlu */ }
  (show ? navigator.setAppBadge() : navigator.clearAppBadge()).catch(() => {});
}

function refreshMutabaahReminder() {
  syncMutabaahBadge();
  const card = document.querySelector('.mutabaah-home');
  if (card) card.outerHTML = mutabaahHomeMarkup();
}

async function loadSurahList() {
  const grid = document.querySelector('#surah-grid');
  try {
    const result = await getJson(`${API_ID}/surat`);
    surahs = result.data;
    if (requestedSurah > 0 && requestedSurah < 115) {
      const number = requestedSurah;
      requestedSurah = 0;
      renderReader(number);
      return;
    }
    grid.removeAttribute('aria-busy');
    document.querySelector('#surah-count').textContent = String(surahs.length);
    drawSurahCards();
    if (document.querySelector('#saved-catalog')?.hidden === false) drawSavedCatalog();
    // Rentang juz memakai nama surah, yang baru tersedia setelah daftar surah dimuat.
    const juzGrid = document.querySelector('#juz-grid');
    if (juzGrid) juzGrid.innerHTML = juzCardsMarkup();
    document.querySelector('#surah-search').addEventListener('input', drawSurahCards);
    document.querySelector('#verse-results')?.addEventListener('click', (event) => {
      if (!event.target.closest('[data-vr-more]')) return;
      verseSearchShown += 20;
      updateVerseSearch(document.querySelector('#surah-search').value, { more: true });
    });
    document.querySelectorAll('#surah-catalog [data-filter]').forEach((button) => button.addEventListener('click', () => {
      document.querySelector('#surah-catalog [data-filter].active')?.classList.remove('active');
      button.classList.add('active');
      drawSurahCards();
    }));
  } catch (error) {
    if (requestedSurah > 0 && requestedSurah < 115) {
      // Daftar surah hanya dipakai untuk nama surah sebelum/sesudah; bacaan tetap bisa dibuka.
      const number = requestedSurah;
      requestedSurah = 0;
      renderReader(number);
      return;
    }
    grid.innerHTML = `<div class="error-state"><strong>Daftar surah belum dapat dimuat.</strong><span>${navigator.onLine ? escapeHtml(error.message) : 'Periksa koneksi internet, lalu coba lagi.'}</span><button class="text-button" onclick="location.reload()">Coba lagi</button></div>`;
  }
}

// Perhitungan jadwal (adhan + tabel zona waktu) dimuat setelah beranda tampil agar tidak menahan tampilan pertama.
let prayerModulePromise = null;
function loadPrayerModule() {
  prayerModulePromise ??= import('./prayer-times.js')
    .then((module) => { prayerModule = module; return module; })
    .catch((error) => { prayerModulePromise = null; throw error; });
  return prayerModulePromise;
}

function bindPrayerTimes() {
  const section = document.querySelector('#prayer-times');
  if (!section) return;
  afterFirstPaint(() => loadPrayerModule()
    .then((module) => { if (section.isConnected) setupPrayerTimes(section, module); })
    .catch(() => {
      const node = section.querySelector('#prayer-schedule');
      if (node) node.innerHTML = '<p class="prayer-empty">Jadwal shalat gagal dimuat. Muat ulang halaman untuk mencoba lagi.</p>';
    }));
}

function setupPrayerTimes(section, {
  clearPrayerLocation, formatPrayerDate, formatPrayerTime, getPrayerSchedule,
  loadPrayerLocation, reverseGeocodePrayerLocation, savePrayerLocation,
}) {
  const status = section.querySelector('#prayer-location-status');
  const scheduleNode = section.querySelector('#prayer-schedule');
  const reminderPanel = section.querySelector('#prayer-reminders');
  const reminderButton = section.querySelector('[data-prayer-reminder]');
  const reminderStatus = section.querySelector('[data-prayer-reminder-status]');
  const gpsButton = section.querySelector('[data-prayer-gps]');
  const nameButton = section.querySelector('[data-prayer-name]');
  const clearButton = section.querySelector('[data-prayer-clear]');
  // Setelah "Hapus lokasi", deteksi otomatis berhenti sampai pengguna menekan "Perbarui lokasi".
  const AUTO_OFF_KEY = 'nurquran-prayer-location-off';
  let location = loadPrayerLocation();
  let reminderEnabled = Boolean(readJson('nurquran-prayer-reminders', false));
  let notificationTimer = null;
  let locationNameLookupInProgress = false;
  let lastLocationNameRequestAt = 0;
  const menu = section.querySelector('.prayer-menu');
  const PRAYER_ICONS = { imsak: 'star', fajr: 'dawn', sunrise: 'sunrise', dhuhr: 'sun', asr: 'sunDim', maghrib: 'sunset', isha: 'moon' };
  let detecting = false;
  let locationError = '';
  let nextPrayerAt = 0;
  let lastRenderAt = 0;

  function countdownLabel(milliseconds) {
    const total = Math.max(0, Math.ceil(milliseconds / 1000));
    const pad = (value) => String(value).padStart(2, '0');
    return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  }

  function coordinateLabel(value, positive, negative) {
    const direction = value < 0 ? negative : positive;
    return `${Math.abs(value).toFixed(3)}° ${direction}`;
  }

  function isCurrentLocation(target) {
    return location?.latitude === target.latitude && location?.longitude === target.longitude;
  }

  async function lookupLocationName() {
    if (!location || locationNameLookupInProgress) return;
    const target = { latitude: location.latitude, longitude: location.longitude };
    locationNameLookupInProgress = true;
    renderSchedule();
    try {
      const wait = Math.max(0, 1000 - (Date.now() - lastLocationNameRequestAt));
      if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
      lastLocationNameRequestAt = Date.now();
      const areaName = await reverseGeocodePrayerLocation(target);
      if (!isCurrentLocation(target)) return;
      const resolvedLocation = { ...location, areaName, areaLookupStatus: 'resolved', areaLookupError: '' };
      location = resolvedLocation;
      try {
        savePrayerLocation(resolvedLocation);
      } catch (error) {
        location = { ...resolvedLocation, areaLookupStatus: 'save-failed', areaLookupError: error.message };
      }
    } catch (error) {
      if (!isCurrentLocation(target)) return;
      const failedLocation = { ...location, areaName: '', areaLookupStatus: 'failed', areaLookupError: error.message };
      location = failedLocation;
      try {
        savePrayerLocation(failedLocation);
      } catch (storageError) {
        location = { ...failedLocation, areaLookupError: `${error.message} (${storageError.message})` };
      }
    } finally {
      locationNameLookupInProgress = false;
      renderSchedule();
    }
  }

  function getNextPrayer(now = new Date()) {
    const today = getPrayerSchedule(location, now);
    const prayer = today.prayers.find((item) => item.time > now);
    if (prayer) return { ...prayer, date: today.date, timeZone: today.timeZone };
    const tomorrow = getPrayerSchedule(location, new Date(now.getTime() + 12 * 60 * 60_000));
    return { ...tomorrow.prayers[0], date: tomorrow.date, timeZone: tomorrow.timeZone, isTomorrow: true };
  }

  function updateReminderButton() {
    const supported = 'Notification' in window;
    reminderButton.disabled = !supported;
    reminderButton.textContent = reminderEnabled ? 'Matikan pengingat' : 'Aktifkan pengingat';
    reminderButton.setAttribute('aria-pressed', String(reminderEnabled));
    if (!supported) reminderStatus.textContent = 'Browser ini tidak mendukung notifikasi.';
    else if (reminderEnabled && Notification.permission !== 'granted') {
      reminderStatus.textContent = 'Izin notifikasi belum aktif. Aktifkan izin di pengaturan browser.';
    } else if (reminderEnabled) reminderStatus.textContent = 'Pengingat aktif selama aplikasi terbuka.';
    else reminderStatus.textContent = 'Pengingat hanya berjalan saat aplikasi terbuka.';
  }

  async function sendPrayerNotification(next) {
    const title = `Waktunya shalat ${next.name}`;
    const options = {
      body: `Sekarang waktu ${next.name.toLowerCase()} · ${formatPrayerTime(next.time, next.timeZone)}`,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: `prayer-${next.key}-${next.date}`,
    };
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(title, options);
      return;
    }
    new Notification(title, options);
  }

  function scheduleNextNotification() {
    clearTimeout(notificationTimer);
    notificationTimer = null;
    if (!location || !reminderEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
    let next;
    try {
      next = getNextPrayer();
    } catch (error) {
      reminderStatus.textContent = `Jadwal pengingat gagal dihitung: ${error.message}`;
      return;
    }
    const delay = Math.max(0, next.time.getTime() - Date.now());
    notificationTimer = setTimeout(() => {
      notificationTimer = null;
      sendPrayerNotification(next).then(scheduleNextNotification).catch((error) => {
        reminderEnabled = false;
        updateReminderButton();
        try {
          localStorage.setItem('nurquran-prayer-reminders', JSON.stringify(false));
          reminderStatus.textContent = `Pengingat gagal ditampilkan: ${error.message}`;
        } catch (storageError) {
          reminderStatus.textContent = `Pengingat gagal ditampilkan: ${error.message}. Status tidak dapat disimpan: ${storageError.message}`;
        }
      });
    }, delay);
  }

  function renderSchedule() {
    lastRenderAt = Date.now();
    status.removeAttribute('title');
    if (!location) {
      nextPrayerAt = 0;
      status.textContent = detecting ? 'Mendeteksi lokasi…' : 'Lokasi belum aktif';
      scheduleNode.innerHTML = detecting
        ? `<div class="prayer-skeleton" role="status" aria-label="Mendeteksi lokasi perangkat"><div class="prayer-skeleton-hero"></div><div class="prayer-skeleton-grid">${'<i></i>'.repeat(7)}</div></div>`
        : `<div class="prayer-empty"><span class="prayer-empty-icon">${icon('mapPin')}</span><strong>Aktifkan lokasi perangkat</strong>
          <p>${escapeHtml(locationError || 'Jadwal shalat dihitung otomatis mengikuti lokasi perangkat Anda.')}</p>
          <button type="button" class="prayer-button primary" data-prayer-detect>Gunakan lokasi saya</button></div>`;
      reminderPanel.hidden = true;
      nameButton.hidden = true;
      clearButton.hidden = true;
      return;
    }
    try {
      const now = new Date();
      const schedule = getPrayerSchedule(location, now);
      const next = getNextPrayer(now);
      const rows = [
        { name: 'Imsak', key: 'imsak', time: schedule.imsak, note: '10 menit sebelum Subuh', secondary: true },
        schedule.prayers[0],
        { name: 'Terbit', key: 'sunrise', time: schedule.sunrise, note: 'Matahari terbit', secondary: true },
        ...schedule.prayers.slice(1),
      ];
      const coordinates = `${coordinateLabel(location.latitude, 'U', 'S')}, ${coordinateLabel(location.longitude, 'T', 'B')}`;
      // Tanpa nama daerah, chip menampilkan kota zona waktu; koordinat hanya muncul sebagai tooltip.
      status.textContent = location.areaName
        || (locationNameLookupInProgress
          ? 'Mencari nama daerah…'
          : `Zona waktu ${schedule.timeZone.split('/').pop().replace(/_/g, ' ')}`);
      status.title = `${coordinates} · ${schedule.timeZone}`;
      nextPrayerAt = next.time.getTime();
      scheduleNode.innerHTML = `<div class="prayer-hero">
          <div class="prayer-hero-main">
            <span class="prayer-hero-label">Shalat berikutnya${next.isTomorrow ? ' · besok' : ''}</span>
            <strong class="prayer-hero-name">${icon(PRAYER_ICONS[next.key])}${escapeHtml(next.name)}</strong>
            <span class="prayer-hero-date">${escapeHtml(formatPrayerDate(now, schedule.timeZone))}</span>
          </div>
          <div class="prayer-hero-side">
            <time class="prayer-hero-time" datetime="${next.time.toISOString()}">${formatPrayerTime(next.time, next.timeZone)}</time>
            <span class="prayer-hero-countdown"><span data-prayer-countdown>${countdownLabel(nextPrayerAt - now.getTime())}</span> lagi</span>
          </div>
        </div>
        <div class="prayer-grid">${rows.map(({ name, key, time, note = '', secondary = false }) => {
          const state = key === next.key ? ' is-next' : time <= now ? ' is-past' : '';
          return `<div class="prayer-time${secondary ? ' secondary' : ''}${state}">
          ${icon(PRAYER_ICONS[key])}<span>${name}</span><time datetime="${time.toISOString()}">${formatPrayerTime(time, schedule.timeZone)}</time>${note ? `<small>${note}</small>` : ''}
        </div>`;
        }).join('')}</div>`;
      reminderPanel.hidden = false;
      nameButton.hidden = Boolean(location.areaName) || locationNameLookupInProgress;
      nameButton.disabled = locationNameLookupInProgress;
      nameButton.textContent = location.areaLookupStatus === 'failed' ? 'Coba lagi nama daerah' : 'Cari nama daerah';
      nameButton.title = location.areaLookupError ?? '';
      clearButton.hidden = false;
      updateReminderButton();
    } catch (error) {
      nextPrayerAt = 0;
      status.textContent = `Jadwal gagal dihitung: ${error.message}`;
      scheduleNode.innerHTML = '<p class="prayer-empty">Tekan “Perbarui lokasi” untuk mendeteksi ulang.</p>';
      reminderPanel.hidden = true;
    }
  }

  function saveLocation(nextLocation) {
    try {
      const savedLocation = { ...nextLocation, areaName: '', areaLookupStatus: 'not-requested', areaLookupError: '' };
      savePrayerLocation(savedLocation);
      location = savedLocation;
      renderSchedule();
      scheduleNextNotification();
    } catch (error) {
      status.textContent = `Lokasi tidak dapat disimpan: ${error.message}`;
    }
  }

  function toggleReminder() {
    if (reminderEnabled) {
      try {
        localStorage.setItem('nurquran-prayer-reminders', JSON.stringify(false));
        reminderEnabled = false;
        clearTimeout(notificationTimer);
        notificationTimer = null;
        updateReminderButton();
      } catch (error) {
        reminderStatus.textContent = `Pengingat tidak dapat dimatikan: ${error.message}`;
      }
      return;
    }
    if (!('Notification' in window)) {
      reminderStatus.textContent = 'Browser ini tidak mendukung notifikasi.';
      return;
    }
    const permissionRequest = Notification.permission === 'default'
      ? Notification.requestPermission()
      : Promise.resolve(Notification.permission);
    permissionRequest.then((permission) => {
      if (permission !== 'granted') {
        reminderStatus.textContent = permission === 'denied'
          ? 'Izin notifikasi ditolak. Ubah izin di pengaturan browser untuk mengaktifkan pengingat.'
          : 'Izin notifikasi belum diberikan.';
        return;
      }
      localStorage.setItem('nurquran-prayer-reminders', JSON.stringify(true));
      reminderEnabled = true;
      updateReminderButton();
      scheduleNextNotification();
    }).catch((error) => {
      reminderStatus.textContent = `Permintaan izin notifikasi gagal: ${error.message}`;
    });
  }

  // silent: pembaruan di latar belakang; jadwal dari lokasi tersimpan tetap tampil bila deteksi gagal.
  function detectLocation({ silent = false } = {}) {
    // Galat tampil di kartu kosong bila belum ada lokasi, atau sebentar di chip bila jadwal sudah tampil.
    const fail = (message) => {
      detecting = false;
      if (silent) return;
      locationError = message;
      renderSchedule();
      if (location) status.textContent = message;
    };
    if (!navigator.geolocation) {
      fail('Browser ini tidak mendukung deteksi lokasi.');
      return;
    }
    gpsButton.disabled = true;
    detecting = true;
    locationError = '';
    if (!silent) {
      renderSchedule();
      if (location) status.textContent = 'Memperbarui lokasi…';
    }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      gpsButton.disabled = false;
      detecting = false;
      // Simpan ulang hanya bila perangkat berpindah (~1 km) agar nama daerah yang sudah dicari tidak hilang.
      const moved = !location || location.source !== 'gps'
        || Math.abs(location.latitude - coords.latitude) > 0.01
        || Math.abs(location.longitude - coords.longitude) > 0.01;
      if (moved) saveLocation({ latitude: coords.latitude, longitude: coords.longitude, source: 'gps' });
      else renderSchedule();
    }, (error) => {
      gpsButton.disabled = false;
      const messages = {
        1: 'Izin lokasi ditolak. Izinkan akses lokasi di pengaturan browser, lalu coba lagi.',
        2: 'Lokasi tidak tersedia. Aktifkan layanan lokasi perangkat, lalu coba lagi.',
        3: 'Permintaan lokasi terlalu lama. Coba lagi.',
      };
      fail(messages[error.code] ?? `Lokasi gagal diperoleh: ${error.message}`);
    }, { enableHighAccuracy: false, timeout: 15_000, maximumAge: 300_000 });
  }

  function requestLocation() {
    try { localStorage.removeItem(AUTO_OFF_KEY); } catch { /* deteksi tetap dijalankan */ }
    detectLocation();
  }

  gpsButton.addEventListener('click', requestLocation);
  scheduleNode.addEventListener('click', (event) => {
    if (event.target.closest('[data-prayer-detect]')) requestLocation();
  });
  // Menu tertutup setelah salah satu aksinya dipilih atau saat pengguna mengetuk di luar menu.
  menu.querySelector('.prayer-menu-list').addEventListener('click', () => { menu.open = false; });
  const closeMenuOnOutsideClick = (event) => {
    if (!section.isConnected) document.removeEventListener('click', closeMenuOnOutsideClick);
    else if (!menu.contains(event.target)) menu.open = false;
  };
  document.addEventListener('click', closeMenuOnOutsideClick);
  nameButton.addEventListener('click', lookupLocationName);
  clearButton.addEventListener('click', () => {
    try {
      clearPrayerLocation();
      localStorage.setItem(AUTO_OFF_KEY, '1');
    } catch (error) {
      status.textContent = `Lokasi tidak dapat dihapus: ${error.message}`;
      return;
    }
    location = null;
    reminderEnabled = false;
    clearTimeout(notificationTimer);
    notificationTimer = null;
    renderSchedule();
    try {
      localStorage.setItem('nurquran-prayer-reminders', JSON.stringify(false));
    } catch (error) {
      status.textContent = `Lokasi dihapus, tetapi status pengingat tidak dapat disimpan: ${error.message}`;
    }
  });
  reminderButton.addEventListener('click', toggleReminder);

  renderSchedule();
  if (location && reminderEnabled) scheduleNextNotification();
  let autoDetect = true;
  try { autoDetect = !localStorage.getItem(AUTO_OFF_KEY); } catch { /* anggap aktif */ }
  if (autoDetect) detectLocation({ silent: Boolean(location) });
  // Hitung mundur berjalan tiap detik; jadwal dirender ulang tiap menit dan saat waktu shalat tiba.
  const ticker = setInterval(() => {
    if (!section.isConnected) { clearInterval(ticker); return; }
    if (!location || !nextPrayerAt) return;
    const remaining = nextPrayerAt - Date.now();
    if (remaining <= 0 || Date.now() - lastRenderAt >= 60_000) { renderSchedule(); return; }
    const countdown = scheduleNode.querySelector('[data-prayer-countdown]');
    if (countdown) countdown.textContent = countdownLabel(remaining);
  }, 1000);
}

/* ---------- Pencarian ayat (terjemahan, Arab, atau rujukan surah:ayat) ---------- */

let verseSearchTimer = null;
let verseSearchToken = 0;
let verseSearchShown = 10;

function surahNameOf(number) {
  return surahs.find((surah) => surah.nomor === number)?.namaLatin ?? `Surah ${number}`;
}

function highlightText(text, pattern) {
  if (!pattern) return escapeHtml(text);
  return text.split(pattern).map((part, index) => (index % 2 ? `<mark>${escapeHtml(part)}</mark>` : escapeHtml(part))).join('');
}

function verseResultMarkup(row, { pattern = null, kind = 'id', translation = '' } = {}) {
  const body = kind === 'ar'
    ? `<p class="vr-arabic" lang="ar" dir="rtl">${highlightText(row.text, pattern)}</p>${translation ? `<p class="vr-text">${escapeHtml(translation)}</p>` : ''}`
    : `<p class="vr-text">${highlightText(row.text, pattern)}</p>`;
  return `<a class="verse-result" href="/?nomor=${row.surah}&amp;ayat=${row.ayah}">
    <span class="vr-ref"><span class="vr-ref-badge">${row.surah}:${row.ayah}</span><strong>QS. ${escapeHtml(surahNameOf(row.surah))}</strong><span class="vr-ref-ayah">ayat ${row.ayah}</span>${icon('chevronRight')}</span>
    ${body}
  </a>`;
}

function updateVerseSearch(raw, { more = false } = {}) {
  const panel = document.querySelector('#verse-results');
  if (!panel) return;
  const query = raw.trim();
  clearTimeout(verseSearchTimer);
  const token = ++verseSearchToken;
  if (!more) verseSearchShown = 10;
  const ref = parseReference(query, surahs);
  if (!ref && query.replace(/\s/g, '').length < 3) {
    panel.hidden = true;
    panel.innerHTML = '';
    return;
  }
  panel.hidden = false;
  const kind = ref ? 'id' : (isArabicQuery(query) ? 'ar' : 'id');
  if (!searchIndexReady(kind) && !more) {
    panel.innerHTML = `<div class="vr-status"><span class="vr-spinner" aria-hidden="true"></span><span>Menyiapkan pencarian di 6.236 ayat…<small>Data diunduh sekali (±${kind === 'ar' ? '190' : '300'} KB), lalu bisa dipakai offline.</small></span></div>`;
  }
  verseSearchTimer = setTimeout(async () => {
    try {
      const rows = await loadSearchIndex(kind, getJson);
      if (token !== verseSearchToken) return;
      if (ref) {
        const row = rows.find((item) => item.surah === ref.surah && item.ayah === ref.ayah) ?? { ...ref, text: '' };
        panel.innerHTML = `<div class="vr-head"><span class="eyebrow">LOMPAT KE AYAT</span></div><div class="vr-list">${verseResultMarkup(row)}</div>`;
        return;
      }
      const terms = queryTerms(query, kind);
      const results = searchVerses(rows, terms);
      let translations = null;
      if (kind === 'ar' && results.length) {
        const idRows = await loadSearchIndex('id', getJson).catch(() => null);
        if (token !== verseSearchToken) return;
        if (idRows) translations = new Map(idRows.map((item) => [`${item.surah}:${item.ayah}`, item.text]));
      }
      const pattern = highlightPattern(terms, kind);
      const shown = results.slice(0, verseSearchShown);
      const rest = results.length - shown.length;
      const quoted = `“${escapeHtml(query)}”`;
      panel.innerHTML = results.length
        ? `<div class="vr-head"><span class="eyebrow">HASIL DI AYAT</span><h3>${results.length.toLocaleString('id-ID')} ayat mengandung ${quoted}</h3></div>
          <div class="vr-list">${shown.map((row) => verseResultMarkup(row, { pattern, kind, translation: translations?.get(`${row.surah}:${row.ayah}`) })).join('')}</div>
          ${rest > 0 ? `<button type="button" class="vr-more" data-vr-more>Tampilkan ${Math.min(20, rest)} ayat lagi <small>(${rest.toLocaleString('id-ID')} tersisa)</small></button>` : ''}`
        : `<div class="vr-empty"><strong>Tidak ada ayat yang mengandung ${quoted}.</strong><span>Coba kata lain, ejaan berbeda, atau rujukan seperti <b>2:255</b> dan <b>yasin 1</b>.</span></div>`;
    } catch {
      if (token !== verseSearchToken) return;
      panel.innerHTML = '<div class="vr-empty"><strong>Pencarian ayat belum tersedia.</strong><span>Sambungkan ke internet sekali untuk mengunduh data pencarian; setelah itu bisa dipakai offline.</span></div>';
    }
  }, searchIndexReady(kind) ? 160 : 0);
}

/* ---------- Progres tilawah: target harian, hari beruntun, khatam ---------- */

const formatPages = (value) => (Math.round(value * 10) / 10).toLocaleString('id-ID', { maximumFractionDigits: 1 });

function progressCardMarkup(editingTarget = false) {
  const stats = progressSummary();
  const ratio = Math.min(1, stats.todayPages / stats.target);
  const met = stats.todayPages >= stats.target;
  const remaining = Math.max(0, stats.target - stats.todayPages);
  const circumference = 2 * Math.PI * 42;
  const weekMax = Math.max(stats.target, ...stats.week.map((day) => day.pages));
  const targetLabel = TARGET_OPTIONS.find(([value]) => value === stats.target)?.[1].replace('hal', 'halaman') ?? `${stats.target} halaman`;
  const khatamPct = Math.floor(stats.khatamPercent * 1000) / 10;
  return `<div class="pc-today">
      <div class="pc-ring${met ? ' met' : ''}" role="img" aria-label="Hari ini ${formatPages(stats.todayPages)} dari ${stats.target} halaman">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="pc-ring-bg" cx="50" cy="50" r="42"/><circle class="pc-ring-fg" cx="50" cy="50" r="42" stroke-dasharray="${circumference.toFixed(1)}" stroke-dashoffset="${(circumference * (1 - ratio)).toFixed(1)}"/></svg>
        <span class="pc-ring-text">${met ? icon('check') : `<strong>${formatPages(stats.todayPages)}</strong><small>/ ${stats.target} hal</small>`}</span>
      </div>
      <div class="pc-today-copy">
        <span class="eyebrow">TARGET HARI INI · ${escapeHtml(targetLabel.toUpperCase())}</span>
        <h3>${met ? 'Target tercapai, alhamdulillah' : (stats.todayPages > 0 ? `${formatPages(remaining)} halaman lagi` : 'Yuk mulai tilawah hari ini')}</h3>
        <p class="pc-streak${stats.streak ? ' on' : ''}">${icon('flame')}${stats.streak ? `${stats.streak} hari beruntun` : 'Capai target untuk memulai hari beruntun'}</p>
        <p class="pc-recap">7 hari terakhir: ${formatPages(stats.week.reduce((sum, day) => sum + day.pages, 0))} halaman · ${stats.week.filter((day) => day.pages >= stats.target).length} dari 7 hari sesuai target</p>
        <button type="button" class="text-button pc-target-button" data-target-edit aria-expanded="${editingTarget}">${icon('sliders')}Atur target</button>
      </div>
    </div>
    <div class="pc-target-row" ${editingTarget ? '' : 'hidden'} role="group" aria-label="Target halaman per hari">${TARGET_OPTIONS.map(([value, label]) => `<button type="button" class="filter${value === stats.target ? ' active' : ''}" data-target-value="${value}">${label}</button>`).join('')}</div>
    <div class="pc-week" aria-label="Tilawah 7 hari terakhir">
      ${stats.week.map((day) => `<span class="pc-day${day.pages >= stats.target ? ' met' : ''}" title="${escapeHtml(day.label)}: ${formatPages(day.pages)} halaman"><span class="pc-bar"><i style="height:${Math.round((Math.min(day.pages, weekMax) / weekMax) * 100)}%"></i></span><small>${escapeHtml(day.label)}</small></span>`).join('')}
    </div>
    <div class="pc-khatam">
      <div class="pc-khatam-head"><span class="eyebrow">PROGRES KHATAM${stats.khatamCount ? ` · KE-${stats.khatamCount + 1}` : ''}</span><strong>${khatamPct.toLocaleString('id-ID')}%</strong></div>
      <div class="pc-juz-grid" aria-label="Progres per juz">${stats.juz.map((value, index) => `<a class="pc-juz${value >= 1 ? ' done' : ''}" href="/?juz=${index + 1}" style="--p:${Math.round(value * 100)}%" title="Juz ${index + 1}: ${Math.round(value * 100)}%"><span>${index + 1}</span></a>`).join('')}</div>
      <p class="pc-khatam-note">${stats.khatamAyat.toLocaleString('id-ID')} dari 6.236 ayat · ${stats.khatamPercent >= 1 ? '<button type="button" class="text-button" data-khatam-new>Mulai khatam berikutnya</button>' : 'dihitung otomatis saat Anda membaca'}</p>
    </div>`;
}

function bindProgressCard() {
  const card = document.querySelector('#progress-card');
  if (!card) return;
  card.addEventListener('click', (event) => {
    if (event.target.closest('[data-target-edit]')) {
      const editing = card.querySelector('.pc-target-row').hidden;
      card.innerHTML = progressCardMarkup(editing);
      return;
    }
    const option = event.target.closest('[data-target-value]');
    if (option) {
      setDailyTarget(Number(option.dataset.targetValue));
      card.innerHTML = progressCardMarkup(false);
      showToast('Target harian diperbarui');
      return;
    }
    if (event.target.closest('[data-khatam-new]') && confirm('Mulai khatam berikutnya? Progres per juz dikosongkan, jumlah khatam bertambah satu.')) {
      startNewKhatam();
      card.innerHTML = progressCardMarkup(false);
    }
  });
}

/* ---------- Ayat tersimpan & koleksi ---------- */

let savedFilter = 'all';

function parseAyahKey(key) {
  const [surah, ayah] = String(key).split(':').map(Number);
  return { surah, ayah };
}

// Nama surah dan terjemahan untuk ayat yang sedang tampil (surah, juz, atau dari data pencarian).
function verseInfoFor(surah, ayah) {
  if (currentSurah?.nomor === surah && document.querySelector('.reader-page')) {
    return { surahName: currentSurah.namaLatin, translation: currentSurah.ayat[ayah - 1]?.teksIndonesia ?? '' };
  }
  if (currentJuzData && document.querySelector('.juz-page')) {
    const index = currentJuzData.arabic.findIndex((item) => item.surah.number === surah && item.numberInSurah === ayah);
    if (index >= 0) return { surahName: currentJuzData.arabic[index].surahName, translation: currentJuzData.indonesian[index]?.text ?? '' };
  }
  return { surahName: surahNameOf(surah), translation: '' };
}

function updateSavedBadge() {
  const count = savedCount();
  document.querySelectorAll('.saved-count').forEach((badge) => {
    badge.textContent = count;
    badge.hidden = !count;
  });
  const tabCount = document.querySelector('#saved-tab-count');
  if (tabCount) tabCount.textContent = count ? `(${count})` : '';
}

function refreshSaveButtons(key) {
  const { surah, ayah } = parseAyahKey(key);
  const saved = Boolean(getSavedItem(surah, ayah));
  document.querySelectorAll(`[data-save-ayah="${key}"]`).forEach((button) => {
    button.classList.toggle('is-saved', saved);
    button.innerHTML = icon(saved ? 'heartFilled' : 'heart');
  });
}

function openSaveDialog(surah, ayah, info = verseInfoFor(surah, ayah)) {
  const dialog = document.querySelector('#save-dialog');
  if (!dialog) return;
  const existing = getSavedItem(surah, ayah);
  let selected = new Set(existing?.collections ?? [DEFAULT_COLLECTION]);
  const body = dialog.querySelector('.save-body');
  const draw = (note = existing?.note ?? '') => {
    const { collections } = savedState();
    body.innerHTML = `<p class="save-ref"><span class="vr-ref-badge">${surah}:${ayah}</span><strong>QS. ${escapeHtml(info.surahName)}</strong><span>ayat ${ayah}</span></p>
      ${info.translation ? `<p class="save-snippet">${escapeHtml(info.translation)}</p>` : ''}
      <span class="save-label">Koleksi</span>
      <div class="save-collections" role="group" aria-label="Pilih koleksi">
        ${collections.map((item) => `<button type="button" class="save-chip${selected.has(item.id) ? ' selected' : ''}" data-collection-id="${item.id}" aria-pressed="${selected.has(item.id)}">${selected.has(item.id) ? icon('check') : ''}${escapeHtml(item.name)}</button>`).join('')}
        <button type="button" class="save-chip add" data-new-collection>${icon('plus')}Koleksi baru</button>
      </div>
      <form class="save-new" hidden><input type="text" maxlength="40" placeholder="Nama koleksi, mis. Ayat motivasi" aria-label="Nama koleksi baru" required><button type="submit" class="text-button">Tambah</button></form>
      <label class="save-label" for="save-note">Catatan pribadi <small>(opsional)</small></label>
      <textarea id="save-note" rows="3" maxlength="500" placeholder="Mis. dibahas di kajian Ahad, target hafalan pekan ini…">${escapeHtml(note)}</textarea>
      <div class="save-actions">${existing ? `<button type="button" class="text-button danger" data-unsave>${icon('trash')}Hapus dari tersimpan</button>` : '<span></span>'}<button type="button" class="primary-button" data-save-confirm>${icon('check')}Simpan</button></div>`;
    body.querySelectorAll('[data-collection-id]').forEach((chip) => chip.addEventListener('click', () => {
      const id = chip.dataset.collectionId;
      if (selected.has(id)) selected.delete(id); else selected.add(id);
      draw(body.querySelector('#save-note').value);
    }));
    const newForm = body.querySelector('.save-new');
    body.querySelector('[data-new-collection]').addEventListener('click', () => {
      newForm.hidden = false;
      newForm.querySelector('input').focus();
    });
    newForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const id = addCollection(newForm.querySelector('input').value);
      if (id) selected.add(id);
      draw(body.querySelector('#save-note').value);
    });
    body.querySelector('[data-unsave]')?.addEventListener('click', () => finish([]));
    body.querySelector('[data-save-confirm]').addEventListener('click', () => finish([...selected]));
  };
  const finish = (collections) => {
    const note = body.querySelector('#save-note')?.value ?? '';
    const kept = saveItem({ surah, ayah, collections, note });
    const key = ayahKey(surah, ayah);
    closeDialog(dialog);
    refreshSaveButtons(key);
    updateSavedBadge();
    if (kept) {
      const names = savedState().collections.filter((item) => collections.includes(item.id)).map((item) => item.name);
      showToast(`Tersimpan di ${names.join(', ')}`);
    } else {
      showToast(existing ? 'Dihapus dari ayat tersimpan' : 'Pilih minimal satu koleksi untuk menyimpan');
    }
    if (document.querySelector('#saved-catalog')) drawSavedCatalog();
  };
  draw();
  openDialog(dialog);
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-save-ayah]');
  if (!button) return;
  event.preventDefault();
  const { surah, ayah } = parseAyahKey(button.dataset.saveAyah);
  openSaveDialog(surah, ayah);
});

async function drawSavedCatalog() {
  const wrap = document.querySelector('#saved-list');
  if (!wrap) return;
  const { collections, items } = savedState();
  if (savedFilter !== 'all' && !collections.some((item) => item.id === savedFilter)) savedFilter = 'all';
  const countIn = (id) => items.filter((item) => item.collections.includes(id)).length;
  const active = collections.find((item) => item.id === savedFilter);
  document.querySelector('#saved-filters').innerHTML = `<button type="button" class="filter${savedFilter === 'all' ? ' active' : ''}" data-saved-filter="all">Semua <small>${items.length}</small></button>
    ${collections.map((item) => `<button type="button" class="filter${savedFilter === item.id ? ' active' : ''}" data-saved-filter="${item.id}">${escapeHtml(item.name)} <small>${countIn(item.id)}</small></button>`).join('')}
    <button type="button" class="filter add-filter" data-saved-new>${icon('plus')}Koleksi</button>
    ${active && active.id !== DEFAULT_COLLECTION ? `<span class="saved-manage"><button type="button" class="text-button" data-saved-rename>${icon('edit')}Ubah nama</button><button type="button" class="text-button danger" data-saved-delete>${icon('trash')}Hapus koleksi</button></span>` : ''}`;
  const shown = savedFilter === 'all' ? items : items.filter((item) => item.collections.includes(savedFilter));
  if (!shown.length) {
    wrap.innerHTML = `<div class="saved-empty">${icon('heart')}<strong>${items.length ? 'Koleksi ini masih kosong.' : 'Belum ada ayat tersimpan.'}</strong><span>Ketuk ikon ♡ pada ayat saat membaca untuk menyimpannya ke koleksi, lengkap dengan catatan pribadi.</span></div>`;
    return;
  }
  const rows = await loadSearchIndex('id').catch(() => null);
  const texts = rows ? new Map(rows.map((row) => [`${row.surah}:${row.ayah}`, row.text])) : new Map();
  const nameOf = (id) => collections.find((item) => item.id === id)?.name ?? '';
  wrap.innerHTML = `<div class="vr-list">${shown.map((item) => `<article class="verse-result saved-card">
      <a class="saved-open" href="/?nomor=${item.surah}&amp;ayat=${item.ayah}">
        <span class="vr-ref"><span class="vr-ref-badge">${item.surah}:${item.ayah}</span><strong>QS. ${escapeHtml(surahNameOf(item.surah))}</strong><span class="vr-ref-ayah">ayat ${item.ayah}</span>${icon('chevronRight')}</span>
        ${texts.get(item.key) ? `<p class="vr-text">${escapeHtml(texts.get(item.key))}</p>` : ''}
      </a>
      ${item.note ? `<p class="saved-note">${icon('note')}<span>${escapeHtml(item.note)}</span></p>` : ''}
      <div class="saved-foot"><span class="saved-tags">${item.collections.map((id) => `<span>${escapeHtml(nameOf(id))}</span>`).join('')}</span>
        <span class="saved-actions"><button type="button" class="ayah-action" data-edit-saved="${item.key}" aria-label="Ubah koleksi dan catatan" title="Ubah">${icon('edit')}</button><button type="button" class="ayah-action" data-remove-saved="${item.key}" aria-label="Hapus dari tersimpan" title="Hapus">${icon('trash')}</button></span></div>
    </article>`).join('')}</div>`;
}

function bindSavedCatalog() {
  const section = document.querySelector('#saved-catalog');
  if (!section) return;
  section.addEventListener('click', (event) => {
    const filter = event.target.closest('[data-saved-filter]');
    if (filter) { savedFilter = filter.dataset.savedFilter; drawSavedCatalog(); return; }
    if (event.target.closest('[data-saved-new]')) {
      const name = prompt('Nama koleksi baru (mis. Ayat motivasi, Hafalan pekan ini):');
      const id = name ? addCollection(name) : null;
      if (id) { savedFilter = id; drawSavedCatalog(); }
      return;
    }
    const active = savedState().collections.find((item) => item.id === savedFilter);
    if (event.target.closest('[data-saved-rename]') && active) {
      const name = prompt('Ubah nama koleksi:', active.name);
      if (name) { renameCollection(active.id, name); drawSavedCatalog(); }
      return;
    }
    if (event.target.closest('[data-saved-delete]') && active) {
      if (confirm(`Hapus koleksi "${active.name}"? Ayat yang hanya ada di koleksi ini ikut terhapus.`)) {
        deleteCollection(active.id);
        savedFilter = 'all';
        updateSavedBadge();
        drawSavedCatalog();
      }
      return;
    }
    const edit = event.target.closest('[data-edit-saved]');
    if (edit) {
      const { surah, ayah } = parseAyahKey(edit.dataset.editSaved);
      const text = edit.closest('.saved-card').querySelector('.vr-text')?.textContent ?? '';
      openSaveDialog(surah, ayah, { surahName: surahNameOf(surah), translation: text });
      return;
    }
    const remove = event.target.closest('[data-remove-saved]');
    if (remove) {
      const { surah, ayah } = parseAyahKey(remove.dataset.removeSaved);
      removeItem(surah, ayah);
      updateSavedBadge();
      drawSavedCatalog();
      showToast(`QS. ${surahNameOf(surah)}: ${ayah} dihapus dari tersimpan`);
    }
  });
}

function flashVerse(node) {
  if (!node) return;
  node.classList.add('search-hit');
  setTimeout(() => node.classList.remove('search-hit'), 2600);
}

/* ---------- Asmaul Husna ---------- */
const ASMA_HAFAL_KEY = 'nurquran-asma-hafal';

function asmaHafal() {
  const list = readJson(ASMA_HAFAL_KEY, []);
  return new Set(Array.isArray(list) ? list.filter((n) => Number.isInteger(n) && n >= 1 && n <= 99) : []);
}

function setAsmaHafal(number, hafal) {
  const set = asmaHafal();
  if (hafal) set.add(number);
  else set.delete(number);
  try {
    localStorage.setItem(ASMA_HAFAL_KEY, JSON.stringify([...set].sort((a, b) => a - b)));
  } catch {
    showToast('Hafalan tidak dapat disimpan di perangkat ini');
  }
}

function asmaByNumber(number) {
  return asmaulHusna[number - 1] ?? null;
}

// Asma hari ini: berganti setiap hari, berurutan 1–99.
function asmaOfToday() {
  return asmaulHusna[dailyIndex(asmaulHusna.length)];
}

function asmaTodayMarkup() {
  const item = asmaOfToday();
  return `<section class="asma-today" aria-label="Asma hari ini">
    <a class="asma-today-card" href="/?kategori=asmaulhusna&asma=${item.urutan}">
      <span class="asma-today-text"><span class="eyebrow">ASMA HARI INI · ${item.urutan}/99</span><strong>${escapeHtml(item.latin)}</strong><small>${escapeHtml(item.arti)}</small></span>
      <span class="asma-today-arabic" lang="ar" dir="rtl">${escapeHtml(item.arabWithHarakat)}</span>
    </a>
  </section>`;
}

function drawAsmaulHusna() {
  const search = document.querySelector('#asma-search');
  const grid = document.querySelector('#asma-grid');
  if (!search || !grid) return;
  const raw = search.value.trim();
  const matchesQuery = asmaMatcher(raw);
  const hafal = asmaHafal();
  const matches = asmaulHusna.filter((item) => {
    if (asmaFilter === 'hafal' && !hafal.has(item.urutan)) return false;
    if (asmaFilter === 'belum' && hafal.has(item.urutan)) return false;
    return matchesQuery(item);
  });
  grid.innerHTML = matches.length
    ? matches.map((item) => {
      const done = hafal.has(item.urutan);
      // Nama tombol diambil dari teks yang terlihat (nomor, nama, arti), agar sama dengan yang diucapkan
      // pengguna perintah suara. Arti disembunyikan dari pembaca layar saat mode hafalan.
      return `<button type="button" class="asma-card${done ? ' is-hafal' : ''}" data-asma-open="${item.urutan}">
        ${numberBadge(item.urutan)}
        <span class="asma-arabic" lang="ar" dir="rtl">${escapeHtml(item.arabWithHarakat)}</span>
        <span class="asma-info"><strong>${escapeHtml(item.latin)}</strong><span${preferences.asmaHafalanMode ? ' aria-hidden="true"' : ''}>${escapeHtml(item.arti)}</span></span>
        ${done ? `<span class="asma-hafal-badge">${icon('check')}<span class="sr-only">sudah hafal</span></span>` : ''}
      </button>`;
    }).join('')
    : `<div class="empty-state">${asmaFilter === 'hafal' && !raw ? 'Belum ada nama yang ditandai hafal.' : asmaFilter === 'belum' && !raw ? 'Masya Allah, semua 99 nama sudah hafal.' : 'Nama tidak ditemukan. Coba kata kunci lain.'}</div>`;
  updateAsmaProgress();
}

function updateAsmaProgress() {
  const panel = document.querySelector('#asma-progress');
  if (!panel) return;
  const count = asmaHafal().size;
  panel.querySelector('[data-asma-hafal-count]').textContent = count === 99 ? 'Masya Allah, 99 nama sudah hafal' : `${count} dari 99 nama sudah hafal`;
  panel.querySelector('.almatsurat-progress-bar i').style.width = `${(count / 99) * 100}%`;
  panel.classList.toggle('is-complete', count === 99);
}

/* Detail satu nama: kaligrafi besar, salin, bagikan gambar, tandai hafal, geser ke nama lain. */
function asmaDetailMarkup() {
  return `<dialog class="asma-detail" id="asma-detail" aria-labelledby="asma-detail-latin">
    <div class="asma-detail-top">
      <span class="asma-detail-position" data-asma-position></span>
      <button type="button" class="icon-button" data-asma-close aria-label="Tutup" title="Tutup">${icon('close')}</button>
    </div>
    <div class="asma-detail-body" data-asma-body>
      <p class="asma-detail-arabic" lang="ar" dir="rtl" data-asma-arabic></p>
      <h3 class="asma-detail-latin" id="asma-detail-latin" data-asma-latin></h3>
      <p class="asma-detail-arti" data-asma-arti></p>
    </div>
    <div class="asma-detail-actions">
      <button type="button" class="asma-action" data-asma-hafal aria-pressed="false">${icon('check')}<span>Sudah hafal</span></button>
      <button type="button" class="asma-action" data-asma-copy>${icon('note')}<span>Salin</span></button>
      <button type="button" class="asma-action" data-asma-share>${icon('share')}<span>Bagikan</span></button>
    </div>
    <div class="asma-detail-nav">
      <button type="button" class="dhikr-focus-nav" data-asma-step="-1" aria-label="Nama sebelumnya" title="Nama sebelumnya">${icon('chevronLeft')}</button>
      <small>Geser atau gunakan panah untuk nama lain</small>
      <button type="button" class="dhikr-focus-nav" data-asma-step="1" aria-label="Nama berikutnya" title="Nama berikutnya">${icon('chevronRight')}</button>
    </div>
  </dialog>`;
}

function renderAsmaDetail(direction = 0) {
  const dialog = document.querySelector('#asma-detail');
  const item = asmaByNumber(asmaDetail.number);
  if (!dialog || !item) return;
  dialog.querySelector('[data-asma-position]').textContent = `Nama ke-${item.urutan} dari 99`;
  dialog.querySelector('[data-asma-arabic]').textContent = item.arabWithHarakat;
  dialog.querySelector('[data-asma-latin]').textContent = item.latin;
  dialog.querySelector('[data-asma-arti]').textContent = item.arti;
  const hafal = asmaHafal().has(item.urutan);
  const hafalButton = dialog.querySelector('[data-asma-hafal]');
  hafalButton.setAttribute('aria-pressed', String(hafal));
  hafalButton.querySelector('span').textContent = hafal ? 'Sudah hafal' : 'Tandai hafal';
  dialog.querySelector('[data-asma-step="-1"]').disabled = item.urutan === 1;
  dialog.querySelector('[data-asma-step="1"]').disabled = item.urutan === 99;
  const body = dialog.querySelector('[data-asma-body]');
  body.classList.remove('slide-next', 'slide-prev');
  if (direction) {
    void body.offsetWidth; // mulai ulang animasi
    body.classList.add(direction > 0 ? 'slide-next' : 'slide-prev');
  }
}

function openAsmaDetail(number) {
  const dialog = document.querySelector('#asma-detail');
  if (!dialog || !asmaByNumber(number)) return;
  asmaDetail.number = number;
  renderAsmaDetail();
  openDialog(dialog);
}

function stepAsmaDetail(delta) {
  const next = asmaDetail.number + delta;
  if (next < 1 || next > 99) return;
  asmaDetail.number = next;
  renderAsmaDetail(delta);
}

function bindAsmaDetail() {
  const dialog = document.querySelector('#asma-detail');
  if (!dialog || dialog.dataset.bound) return;
  dialog.dataset.bound = 'true';
  closeOnBackdrop(dialog);
  dialog.addEventListener('close', () => {
    // Daftar ikut menunjukkan nama terakhir yang dibuka dan status hafalnya.
    drawAsmaulHusna();
    document.querySelector(`#asma-grid [data-asma-open="${asmaDetail.number}"]`)?.scrollIntoView({ block: 'nearest' });
  });
  dialog.addEventListener('click', async (event) => {
    const item = asmaByNumber(asmaDetail.number);
    if (event.target.closest('[data-asma-close]')) {
      closeDialog(dialog);
      return;
    }
    const step = event.target.closest('[data-asma-step]');
    if (step) {
      stepAsmaDetail(Number(step.dataset.asmaStep));
      return;
    }
    if (event.target.closest('[data-asma-hafal]')) {
      const hafal = !asmaHafal().has(item.urutan);
      setAsmaHafal(item.urutan, hafal);
      navigator.vibrate?.(hafal ? [20, 40, 20] : 10);
      renderAsmaDetail();
      updateAsmaProgress();
      return;
    }
    if (event.target.closest('[data-asma-copy]')) {
      try {
        await navigator.clipboard.writeText(`${item.arabWithHarakat}\n${item.latin} — ${item.arti}`);
        showToast(`${item.latin} disalin`);
      } catch {
        showToast('Tidak dapat menyalin di perangkat ini');
      }
      return;
    }
    const share = event.target.closest('[data-asma-share]');
    if (share && !share.disabled) {
      share.disabled = true;
      showToast('Menyiapkan gambar...');
      try {
        const result = await shareTextImage({
          arabic: item.arabWithHarakat,
          translation: `${item.latin} — ${item.arti}`,
          reference: `Asmaul Husna · ${item.urutan}`,
          fileName: `Asmaul-Husna-${item.urutan}.png`,
        });
        if (result === 'downloaded') showToast('Gambar tersimpan di folder unduhan');
        else if (result === 'shared') showToast('Gambar siap dibagikan');
      } catch {
        showToast('Gambar gagal dibuat. Coba lagi.');
      } finally {
        share.disabled = false;
      }
    }
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); stepAsmaDetail(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); stepAsmaDetail(-1); }
  });
  // Geser ke kiri = nama berikutnya, ke kanan = sebelumnya (hanya gerakan yang jelas mendatar).
  let touchStart = null;
  const body = dialog.querySelector('[data-asma-body]');
  body.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    touchStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  body.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.x;
    const dy = touch.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) stepAsmaDetail(dx < 0 ? 1 : -1);
  }, { passive: true });
}

// Dipanggil tiap halaman utama digambar ulang: elemen pencarian dan grid selalu baru.
function bindAsmaulHusna() {
  const grid = document.querySelector('#asma-grid');
  if (!grid || grid.dataset.bound) return;
  grid.dataset.bound = 'true';
  bindAsmaDetail();
  document.querySelector('#asma-search')?.addEventListener('input', drawAsmaulHusna);
  document.querySelectorAll('[data-asma-filter]').forEach((button) => button.addEventListener('click', () => {
    asmaFilter = button.dataset.asmaFilter;
    document.querySelectorAll('[data-asma-filter]').forEach((item) => {
      item.classList.toggle('active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
    drawAsmaulHusna();
  }));
  document.querySelector('#asma-hafalan-mode')?.addEventListener('change', (event) => {
    preferences.asmaHafalanMode = event.currentTarget.checked;
    savePreferences();
    grid.classList.toggle('hafalan', preferences.asmaHafalanMode);
    drawAsmaulHusna();
  });
  grid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-asma-open]');
    if (!card) return;
    // Mode hafalan: ketukan pertama membuka arti di kartu (untuk menguji diri), ketukan berikutnya membuka detail.
    if (preferences.asmaHafalanMode && !card.classList.contains('revealed')) {
      card.classList.add('revealed');
      return;
    }
    openAsmaDetail(Number(card.dataset.asmaOpen));
  });
}

/* ---------- Arba'in Nawawi ---------- */
const ARBAIN_STORAGE_KEY = 'nurquran-arbain-hafal';

function arbainMemorized() {
  const saved = readJson(ARBAIN_STORAGE_KEY, []);
  return new Set(Array.isArray(saved) ? saved.map(Number) : []);
}

const ARBAIN_LAST_KEY = 'nurquran-arbain-last';

function setArbainMemorized(number, hafal) {
  const memorized = arbainMemorized();
  if (hafal) memorized.add(number);
  else memorized.delete(number);
  try {
    localStorage.setItem(ARBAIN_STORAGE_KEY, JSON.stringify([...memorized].sort((a, b) => a - b)));
  } catch {
    showToast('Hafalan tidak dapat disimpan di perangkat ini');
  }
}

// Data 42 hadis cukup besar (teks Arab lengkap) dan hanya dipakai di tab Arba'in: dimuat saat tab dibuka.
let ARBAIN_HADITHS = [];
let arbainDataPromise = null;
function loadArbainData() {
  arbainDataPromise ??= import('./arbain-data.js').then((module) => { ARBAIN_HADITHS = module.ARBAIN_HADITHS; })
    .catch((error) => { arbainDataPromise = null; throw error; });
  return arbainDataPromise;
}

function arbainByNumber(number) {
  return ARBAIN_HADITHS.find((hadith) => hadith.number === number) ?? null;
}

// Hadis pekan ini: berganti setiap Senin, berurutan 1–42 (pas untuk target satu hadis per pekan).
function arbainOfWeek() {
  return ARBAIN_HADITHS[weeklyIndex(ARBAIN_HADITHS.length)];
}

function arbainWeekMarkup() {
  if (!ARBAIN_HADITHS.length) return '<div class="arbain-week"></div>';
  const hadith = arbainOfWeek();
  const last = readJson(ARBAIN_LAST_KEY, null);
  const lastHadith = last && arbainByNumber(Number(last.number));
  const resume = lastHadith && lastHadith.number !== hadith.number
    ? `<button type="button" class="arbain-resume" data-arbain-open="${lastHadith.number}">${icon('arrowUpRight')}<span>Lanjutkan hadis ke-${lastHadith.number}: ${escapeHtml(lastHadith.title)}</span></button>`
    : '';
  return `<div class="arbain-week">
    <button type="button" class="arbain-week-card" data-arbain-open="${hadith.number}">
      <span class="eyebrow">HADIS PEKAN INI · NO. ${hadith.number}</span>
      <strong>${escapeHtml(hadith.title)}</strong>
      <small>Dari ${escapeHtml(hadith.narrator)} · ${escapeHtml(hadith.source)}</small>
      <span class="arbain-week-cta">Baca &amp; hafalkan${icon('chevronRight')}</span>
    </button>
    ${resume}
  </div>`;
}

function updateArbainProgress() {
  const memorized = arbainMemorized();
  const total = ARBAIN_HADITHS.length;
  document.querySelectorAll('[data-arbain-card]').forEach((card) => {
    card.classList.toggle('is-done', memorized.has(Number(card.dataset.arbainCard)));
  });
  const panel = document.querySelector('#arbain-progress');
  if (!panel) return;
  const count = ARBAIN_HADITHS.filter((hadith) => memorized.has(hadith.number)).length;
  panel.querySelector('[data-arbain-done]').textContent = count === total
    ? `Masya Allah, semua ${total} hadis sudah dihafal`
    : `${count} dari ${total} hadis sudah dihafal`;
  panel.querySelector('.almatsurat-progress-bar i').style.width = `${(count / total) * 100}%`;
  panel.classList.toggle('is-complete', count === total);
}

function drawArbain() {
  const list = document.querySelector('#arbain-list');
  if (!list) return;
  if (!ARBAIN_HADITHS.length) {
    list.setAttribute('aria-busy', 'true');
    list.innerHTML = '<div class="empty-state">Memuat hadis…</div>';
    loadArbainData().then(() => {
      list.removeAttribute('aria-busy');
      const week = document.querySelector('.arbain-week');
      if (week) week.outerHTML = arbainWeekMarkup();
      drawArbain();
    }).catch(() => {
      list.removeAttribute('aria-busy');
      list.innerHTML = '<div class="empty-state">Hadis gagal dimuat. Periksa koneksi lalu buka tab ini lagi.</div>';
    });
    return;
  }
  const raw = document.querySelector('#arbain-search')?.value.trim() ?? '';
  const matchesQuery = arbainMatcher(raw);
  const memorized = arbainMemorized();
  const matches = ARBAIN_HADITHS.filter((hadith) => {
    if (arbainFilter === 'hafal' && !memorized.has(hadith.number)) return false;
    if (arbainFilter === 'belum' && memorized.has(hadith.number)) return false;
    return matchesQuery(hadith);
  });
  list.innerHTML = matches.length
    ? matches.map((hadith) => `<button type="button" class="arbain-card" data-arbain-card="${hadith.number}" data-arbain-open="${hadith.number}">
      <span class="dhikr-number">${hadith.number}</span>
      <span class="arbain-title"><strong>${escapeHtml(hadith.title)}</strong><small>Dari ${escapeHtml(hadith.narrator)} · ${escapeHtml(hadith.source)}</small></span>
      <span class="arbain-badge">${icon('check')}Hafal</span>
      ${icon('chevronRight')}
    </button>`).join('')
    : `<div class="empty-state">${arbainFilter === 'hafal' && !raw ? 'Belum ada hadis yang ditandai hafal.' : arbainFilter === 'belum' && !raw ? 'Masya Allah, semua hadis sudah dihafal.' : 'Hadis tidak ditemukan. Coba kata kunci lain, misalnya “niat” atau nomor hadis.'}</div>`;
  updateArbainProgress();
}

/* Tampilan baca satu hadis: layar penuh, geser untuk pindah, salin, bagikan, tandai hafal. */
function arbainReaderMarkup() {
  return `<dialog class="dhikr-focus hadith-reader" id="hadith-reader" aria-labelledby="hadith-reader-title">
    <div class="dhikr-focus-top">
      <button type="button" class="icon-button" data-hadith-close aria-label="Tutup" title="Tutup">${icon('close')}</button>
      <div class="dhikr-focus-meta"><span data-hadith-position></span><strong id="hadith-reader-title" data-hadith-title></strong></div>
      <span class="arbain-badge hadith-reader-badge">${icon('check')}Hafal</span>
    </div>
    <div class="dhikr-focus-progress" aria-hidden="true"><i></i></div>
    <div class="dhikr-focus-body hadith-reader-body" data-hadith-body>
      <p class="hadith-reader-narrator" data-hadith-narrator></p>
      <div class="hadith-reader-arabic-wrap">
        <p class="arbain-arabic" lang="ar" dir="rtl" data-hadith-arabic></p>
        <button type="button" class="hadith-reveal" data-hadith-reveal>${icon('eye')}Ketuk untuk melihat teks Arab</button>
      </div>
      <p class="arbain-meaning" data-hadith-meaning></p>
      <p class="hadith-reader-source" data-hadith-source></p>
    </div>
    <div class="hadith-reader-bar">
      <button type="button" class="dhikr-focus-nav" data-hadith-step="-1" aria-label="Hadis sebelumnya" title="Hadis sebelumnya">${icon('chevronLeft')}</button>
      <div class="hadith-reader-actions">
        <button type="button" class="asma-action" data-hadith-hafal aria-pressed="false">${icon('check')}<span>Tandai hafal</span></button>
        <button type="button" class="asma-action" data-hadith-copy>${icon('note')}<span>Salin</span></button>
        <button type="button" class="asma-action" data-hadith-share>${icon('share')}<span>Bagikan</span></button>
      </div>
      <button type="button" class="dhikr-focus-nav" data-hadith-step="1" aria-label="Hadis berikutnya" title="Hadis berikutnya">${icon('chevronRight')}</button>
    </div>
  </dialog>`;
}

function arbainShareText(hadith) {
  return `${hadith.title} — Arba’in Nawawi no. ${hadith.number}\n\n${hadith.arabic}\n\n${hadith.meaning}\n\n(${hadith.source})`;
}

function renderArbainReader(direction = 0) {
  const dialog = document.querySelector('#hadith-reader');
  const hadith = arbainByNumber(arbainReader.number);
  if (!dialog || !hadith) return;
  const total = ARBAIN_HADITHS.length;
  const memorized = arbainMemorized();
  const hafal = memorized.has(hadith.number);
  dialog.querySelector('[data-hadith-position]').textContent = `Hadis ke-${hadith.number} dari ${total}`;
  dialog.querySelector('[data-hadith-title]').textContent = hadith.title;
  dialog.querySelector('[data-hadith-narrator]').textContent = `Dari ${hadith.narrator}`;
  dialog.querySelector('[data-hadith-arabic]').textContent = hadith.arabic;
  dialog.querySelector('[data-hadith-meaning]').textContent = hadith.meaning;
  dialog.querySelector('[data-hadith-source]').textContent = hadith.source;
  dialog.querySelector('.dhikr-focus-progress i').style.width = `${(memorized.size / total) * 100}%`;
  dialog.classList.toggle('is-hafal', hafal);
  // Mode hafalan: teks Arab disamarkan sampai diketuk, untuk menguji hafalan dari terjemahannya.
  dialog.classList.toggle('hide-arabic', Boolean(preferences.arbainHafalanMode) && !arbainReader.revealed);
  const hafalButton = dialog.querySelector('[data-hadith-hafal]');
  hafalButton.setAttribute('aria-pressed', String(hafal));
  hafalButton.querySelector('span').textContent = hafal ? 'Sudah hafal' : 'Tandai hafal';
  dialog.querySelector('[data-hadith-step="-1"]').disabled = hadith.number === 1;
  dialog.querySelector('[data-hadith-step="1"]').disabled = hadith.number === total;
  const body = dialog.querySelector('[data-hadith-body]');
  if (direction) {
    body.scrollTop = 0;
    body.classList.remove('slide-next', 'slide-prev');
    void body.offsetWidth; // mulai ulang animasi
    body.classList.add(direction > 0 ? 'slide-next' : 'slide-prev');
  }
}

function openArbainReader(number) {
  const dialog = document.querySelector('#hadith-reader');
  if (!dialog || !arbainByNumber(number)) return;
  arbainReader.number = number;
  arbainReader.revealed = false;
  dialog.querySelector('[data-hadith-body]').scrollTop = 0;
  renderArbainReader();
  openDialog(dialog);
  try { localStorage.setItem(ARBAIN_LAST_KEY, JSON.stringify({ number, at: Date.now() })); } catch { /* opsional */ }
}

function stepArbainReader(delta) {
  const next = arbainReader.number + delta;
  if (!arbainByNumber(next)) return;
  arbainReader.number = next;
  arbainReader.revealed = false;
  renderArbainReader(delta);
  try { localStorage.setItem(ARBAIN_LAST_KEY, JSON.stringify({ number: next, at: Date.now() })); } catch { /* opsional */ }
}

async function shareArbain(hadith, button) {
  if (button.disabled) return;
  button.disabled = true;
  try {
    // Hadis pendek dibagikan sebagai gambar; hadis panjang sebagai teks agar tidak terpotong.
    if (textImageFits(hadith.arabic, hadith.meaning)) {
      showToast('Menyiapkan gambar...');
      const result = await shareTextImage({
        arabic: hadith.arabic,
        translation: hadith.meaning,
        reference: `Arba’in Nawawi · ${hadith.number} · ${hadith.source}`,
        fileName: `Arbain-Nawawi-${hadith.number}.png`,
      });
      if (result === 'downloaded') showToast('Gambar tersimpan di folder unduhan');
      else if (result === 'shared') showToast('Gambar siap dibagikan');
      return;
    }
    const text = arbainShareText(hadith);
    if (navigator.share) {
      try {
        await navigator.share({ title: hadith.title, text });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }
    await navigator.clipboard.writeText(text);
    showToast('Hadis disalin. Tempelkan untuk membagikan.');
  } catch {
    showToast('Hadis gagal dibagikan. Coba lagi.');
  } finally {
    button.disabled = false;
  }
}

function bindArbainReader() {
  const dialog = document.querySelector('#hadith-reader');
  if (!dialog || dialog.dataset.bound) return;
  dialog.dataset.bound = 'true';
  dialog.addEventListener('close', () => {
    // Daftar mengikuti status hafal terbaru dan menunjukkan hadis terakhir yang dibaca.
    drawArbain();
    const week = document.querySelector('.arbain-week');
    if (week) week.outerHTML = arbainWeekMarkup();
    document.querySelector(`#arbain-list [data-arbain-card="${arbainReader.number}"]`)?.scrollIntoView({ block: 'nearest' });
  });
  dialog.addEventListener('click', async (event) => {
    const hadith = arbainByNumber(arbainReader.number);
    if (event.target.closest('[data-hadith-close]')) {
      closeDialog(dialog);
      return;
    }
    const step = event.target.closest('[data-hadith-step]');
    if (step) {
      stepArbainReader(Number(step.dataset.hadithStep));
      return;
    }
    if (event.target.closest('[data-hadith-reveal]') || (dialog.classList.contains('hide-arabic') && event.target.closest('[data-hadith-arabic]'))) {
      arbainReader.revealed = true;
      renderArbainReader();
      return;
    }
    if (event.target.closest('[data-hadith-hafal]')) {
      const hafal = !arbainMemorized().has(hadith.number);
      setArbainMemorized(hadith.number, hafal);
      navigator.vibrate?.(hafal ? [20, 40, 20] : 10);
      if (hafal) showToast(`Hadis ke-${hadith.number} ditandai hafal`);
      renderArbainReader();
      updateArbainProgress();
      return;
    }
    if (event.target.closest('[data-hadith-copy]')) {
      try {
        await navigator.clipboard.writeText(arbainShareText(hadith));
        showToast('Hadis disalin');
      } catch {
        showToast('Tidak dapat menyalin di perangkat ini');
      }
      return;
    }
    const share = event.target.closest('[data-hadith-share]');
    if (share) shareArbain(hadith, share);
  });
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') { event.preventDefault(); stepArbainReader(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); stepArbainReader(-1); }
  });
  // Geser ke kiri = hadis berikutnya, ke kanan = sebelumnya (hanya gerakan yang jelas mendatar).
  let touchStart = null;
  const body = dialog.querySelector('[data-hadith-body]');
  body.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    touchStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  body.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.x;
    const dy = touch.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) stepArbainReader(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function bindArbain() {
  bindArbainReader();
  // Kartu daftar, kartu "Hadis pekan ini", dan tautan "Lanjutkan" membuka tampilan baca.
  document.querySelector('#arbain-catalog')?.addEventListener('click', (event) => {
    const open = event.target.closest('[data-arbain-open]');
    if (open) openArbainReader(Number(open.dataset.arbainOpen));
  });
  document.querySelector('#arbain-search')?.addEventListener('input', drawArbain);
  document.querySelectorAll('[data-arbain-filter]').forEach((button) => button.addEventListener('click', () => {
    arbainFilter = button.dataset.arbainFilter;
    document.querySelectorAll('[data-arbain-filter]').forEach((item) => {
      item.classList.toggle('active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
    drawArbain();
  }));
  document.querySelector('#arbain-hafalan-mode')?.addEventListener('change', (event) => {
    preferences.arbainHafalanMode = event.currentTarget.checked;
    savePreferences();
  });
}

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

// Data sudah ada di dalam aplikasi: cukup pasang aksi dan gambar daftarnya.
function loadAsmaulHusna() {
  const grid = document.querySelector('#asma-grid');
  if (!grid) return;
  bindAsmaulHusna();
  if (!grid.querySelector('[data-asma-open], .empty-state')) drawAsmaulHusna();
  if (requestedAsma >= 1 && requestedAsma <= 99) {
    const number = requestedAsma;
    requestedAsma = 0;
    requestAnimationFrame(() => openAsmaDetail(number));
  }
}

function drawSurahCards() {
  const raw = document.querySelector('#surah-search').value;
  const term = raw.trim().toLocaleLowerCase('id');
  updateVerseSearch(raw);
  const filter = document.querySelector('#surah-catalog [data-filter].active')?.dataset.filter ?? 'all';
  const matches = surahs.filter((surah) => {
    const searchable = `${surah.namaLatin} ${surah.arti} ${surah.nama} ${surah.nomor}`.toLocaleLowerCase('id');
    const place = String(surah.tempatTurun).toLowerCase();
    return searchable.includes(term) && (filter === 'all' || place.includes(filter));
  });
  const last = readJson('nurquran-last-read', null);
  // Bila kata kunci dicari juga di ayat, panel hasil ayat yang memberi tahu; daftar surah cukup dikosongkan.
  const searchesVerses = Boolean(parseReference(raw, surahs)) || raw.replace(/\s/g, '').length >= 3;
  document.querySelector('#surah-grid').innerHTML = matches.length
    ? matches.map((surah) => surahCardMarkup(surah, last)).join('')
    : (searchesVerses ? '' : '<div class="empty-state">Surah tidak ditemukan. Coba kata kunci lain.</div>');
}

// Nama surah dalam kaligrafi (huruf "sura_names" dari Quran.com): nomor surah tiga digit diubah
// oleh huruf itu menjadi kaligrafi nama surahnya; "surah" menjadi kaligrafi سُورَةُ.
function surahCalligraphy(number, label = '', withWord = false) {
  const code = String(number).padStart(3, '0');
  return `<span class="surah-calligraphy" role="img" aria-label="${escapeHtml(label || `Surah ${number}`)}">${withWord ? '<span>surah</span>' : ''}<span>${code}</span></span>`;
}

// Nomor dalam bingkai bintang delapan (seperti hiasan ۞ di mushaf).
const STAR_BADGE = '<svg class="star-badge" viewBox="0 0 44 44" aria-hidden="true"><rect x="9" y="9" width="26" height="26" rx="4"/><rect x="9" y="9" width="26" height="26" rx="4" transform="rotate(45 22 22)"/><circle cx="22" cy="22" r="11.5"/></svg>';

function numberBadge(number) {
  return `<span class="surah-number">${STAR_BADGE}<b>${number}</b></span>`;
}

function lastReadRibbon(text) {
  return `<span class="last-read-ribbon">${icon('bookmarkFilled')}${escapeHtml(text)}</span>`;
}

function surahCardMarkup(surah, last) {
  const isLast = last?.number === surah.nomor;
  const isMakki = String(surah.tempatTurun).toLowerCase().includes('mekah');
  const progress = isLast ? Math.min(100, Math.max(2, Math.round((Number(last.ayah) / surah.jumlahAyat) * 100))) : 0;
  return `<a class="surah-card${isLast ? ' is-last-read' : ''}" href="/?nomor=${surah.nomor}"${isLast ? ` style="--progress:${progress}%"` : ''}>
    ${numberBadge(surah.nomor)}
    <span class="surah-names"><strong>${escapeHtml(surah.namaLatin)}</strong><small>${escapeHtml(surah.arti)}</small>
      <span class="surah-meta"><span class="place-tag ${isMakki ? 'makki' : 'madani'}">${isMakki ? 'Makkiyah' : 'Madaniyah'}</span><span>${surah.jumlahAyat} ayat</span></span></span>
    <span class="surah-arabic">${surahCalligraphy(surah.nomor, surah.nama)}</span>
    ${isLast ? `${lastReadRibbon(`Terakhir dibaca · ayat ${last.ayah}`)}<span class="card-progress" aria-hidden="true"></span>` : ''}
  </a>`;
}

// Awal–akhir tiap juz (surah:ayat) dan nama juz yang lazim dipakai (kata pembukanya).
const JUZ_INFO = [
  ['1:1', '2:141', 'الم'], ['2:142', '2:252', 'سيقول'], ['2:253', '3:92', 'تلك الرسل'], ['3:93', '4:23', 'لن تنالوا'],
  ['4:24', '4:147', 'والمحصنات'], ['4:148', '5:81', 'لا يحب الله'], ['5:82', '6:110', 'وإذا سمعوا'], ['6:111', '7:87', 'ولو أننا'],
  ['7:88', '8:40', 'قال الملأ'], ['8:41', '9:92', 'واعلموا'], ['9:93', '11:5', 'يعتذرون'], ['11:6', '12:52', 'وما من دابة'],
  ['12:53', '14:52', 'وما أبرئ'], ['15:1', '16:128', 'ربما'], ['17:1', '18:74', 'سبحان الذي'], ['18:75', '20:135', 'قال ألم'],
  ['21:1', '22:78', 'اقترب'], ['23:1', '25:20', 'قد أفلح'], ['25:21', '27:55', 'وقال الذين'], ['27:56', '29:45', 'أمن خلق'],
  ['29:46', '33:30', 'اتل ما أوحي'], ['33:31', '36:27', 'ومن يقنت'], ['36:28', '39:31', 'وما لي'], ['39:32', '41:46', 'فمن أظلم'],
  ['41:47', '45:37', 'إليه يرد'], ['46:1', '51:30', 'حم'], ['51:31', '57:29', 'قال فما خطبكم'], ['58:1', '66:12', 'قد سمع الله'],
  ['67:1', '77:50', 'تبارك الذي'], ['78:1', '114:6', 'عم'],
];

function juzRangeText(start, end) {
  const label = (ref) => {
    const [surah, ayah] = ref.split(':').map(Number);
    const name = surahs.find((item) => item.nomor === surah)?.namaLatin;
    return name ? `${name} ${ayah}` : `QS ${surah}:${ayah}`;
  };
  return `${label(start)} – ${label(end)}`;
}

// Jumlah ayat dalam satu juz dari rujukan awal–akhir (surah:ayat); 0 bila daftar surah belum dimuat.
function juzAyahCount(start, end) {
  const [startSurah, startAyah] = start.split(':').map(Number);
  const [endSurah, endAyah] = end.split(':').map(Number);
  let total = 0;
  for (let number = startSurah; number <= endSurah; number += 1) {
    const length = surahs.find((item) => item.nomor === number)?.jumlahAyat;
    if (!length) return 0;
    total += (number === endSurah ? endAyah : length) - (number === startSurah ? startAyah : 1) + 1;
  }
  return total;
}

function juzCardsMarkup() {
  const lastJuz = readJson('nurquran-last-juz', null);
  return JUZ_INFO.map(([start, end, name], index) => {
    const number = index + 1;
    const isLast = lastJuz?.juz === number;
    // Halaman awal juz pada mushaf 604 halaman: juz 2 di halaman 22, lalu setiap 20 halaman.
    const page = number === 1 ? 1 : 2 + (number - 1) * 20;
    // Progres juz terakhir dibaca; jumlah ayat juz baru bisa dihitung setelah daftar surah dimuat.
    const total = isLast ? juzAyahCount(start, end) : 0;
    const progress = total && Number.isInteger(lastJuz.index)
      ? Math.min(100, Math.max(2, Math.round(((lastJuz.index + 1) / total) * 100))) : 0;
    return `<a class="juz-card${isLast ? ' is-last-read' : ''}" href="/?juz=${number}"${progress ? ` style="--progress:${progress}%"` : ''}>
      ${numberBadge(number)}
      <span class="juz-info"><strong>Juz ${number}</strong><small>${escapeHtml(juzRangeText(start, end))}</small>
        <span class="surah-meta"><span>Mulai hal. ${page}</span></span></span>
      <span class="juz-arabic" lang="ar" dir="rtl">${name}</span>
      ${isLast ? lastReadRibbon(`Terakhir dibaca · ${lastJuz.surahName ?? ''} ${lastJuz.ayah ?? ''}`.trim()) : ''}
      ${progress ? '<span class="card-progress" aria-hidden="true"></span>' : ''}
    </a>`;
  }).join('');
}

async function renderReader(number) {
  currentJuzData = null;
  app.innerHTML = shell(readerSkeleton('Membuka surah...'));
  bindShell();
  try {
    const [indonesian, english] = await Promise.all([
      getJson(`${API_ID}/surat/${number}`),
      getJson(`${API_EN}/surah/${number}/en.pickthall`).catch(() => null),
    ]);
    const previousSurahNumber = currentSurah?.nomor;
    const isNewSurah = previousSurahNumber !== indonesian.data.nomor;
    if (isNewSurah) {
      stopAudio();
      synchronizedChapter = null;
    }
    currentSurah = indonesian.data;
    currentSurah.ayat = currentSurah.ayat.map((ayah) => ({
      ...ayah,
      audio: withKidsAudio(ayah.audio, currentSurah.nomor, ayah.nomorAyat),
    }));
    if (preferences.qari === SYNC_RECITER_ID) {
      try {
        await loadSynchronizedChapter(number);
      } catch (error) {
        synchronizedChapter = null;
        audioStatusMessage = error.message;
      }
    }
    if (previousSurahNumber !== currentSurah.nomor || !activeVerseRange) {
      activeVerseRange = { start: 1, end: currentSurah.ayat.length };
    } else {
      activeVerseRange = {
        start: Math.min(activeVerseRange.start, currentSurah.ayat.length),
        end: Math.min(activeVerseRange.end, currentSurah.ayat.length),
      };
    }
    currentEnglishAyahs = english?.data?.ayahs ?? [];
    const last = readJson('nurquran-last-read', {});
    const targetAyah = requestedAyah >= 1 && requestedAyah <= currentSurah.ayat.length ? requestedAyah : 0;
    requestedAyah = 0;
    // Dibuka di posisi baca terakhir yang dilihat; bila tidak ada, di penanda bacaan terakhir.
    const resume = readJson(RESUME_KEY, {});
    const resumeHere = resume.kind === 'surah' && resume.number === Number(number) && (resume.at ?? 0) >= (last.number === Number(number) ? (last.at ?? 0) : 0);
    const savedAyah = resumeHere ? resume.ayah : (last.number === Number(number) ? last.ayah : 1);
    const initialAyah = targetAyah || Math.min(Math.max(Number(savedAyah) || 1, 1), currentSurah.ayat.length);
    if (isNewSurah) audioCurrentAyah = initialAyah;
    else audioCurrentAyah = Math.min(audioCurrentAyah, currentSurah.ayat.length);
    // Membuka surah tidak mengubah bacaan terakhir; hanya tombol penanda yang mengubahnya.
    tafsirByAyah = new Map();
    tafsirStatus = 'loading';
    wajizByAyah = new Map();
    wajizStatus = 'idle';
    await ensureScriptText();
    // Ayat tujuan digulir sendiri di bawah (ke bagian atas layar), jadi drawReader tidak ikut menggulir.
    drawReader(initialAyah, { scroll: !targetAyah });
    if (targetAyah && preferences.readingMode !== 'mushaf') {
      const target = verseNode(targetAyah);
      // Ayat panjang (mis. Ayat Kursi) dibuka dari awal ayat, bukan di tengah layar.
      requestAnimationFrame(() => scrollToVerse(target));
      flashVerse(target);
    }
    loadTafsir(number);
    if (tafsirKind === 'wajiz') loadTafsirWajiz(number);
  } catch (error) {
    app.innerHTML = shell(`<main class="error-page"><span class="eyebrow">GAGAL MEMUAT</span><h1>Surah belum tersedia.</h1><p>${navigator.onLine ? escapeHtml(error.message) : 'Surah ini belum tersimpan untuk dibaca offline.'}</p><a class="primary-button" href="/">Kembali ke daftar surah</a></main>`);
    bindShell();
  }
}

function stopAudio() {
  audioOperation += 1;
  audioPlayer.pause();
  audioPlayer.removeAttribute('src');
  audioPlayer.load();
  audioPlayer.dataset.audioMode = '';
  audioStatusMessage = '';
  ayahPlayCount = 0;
  rangePlayCount = 0;
  setActiveTimedWord(null, null);
}

async function renderJuz(number) {
  const isNewJuz = currentJuzData?.number !== number;
  currentSurah = null;
  currentJuzData = null;
  if (isNewJuz) audioCurrentJuzIndex = 0;
  stopAudio();
  app.innerHTML = shell(readerSkeleton('Membuka juz...'));
  bindShell();
  try {
    const [arabic, indonesian, english] = await Promise.all([
      getJson(`${API_EN}/juz/${number}/quran-uthmani`),
      getJson(`${API_EN}/juz/${number}/id.indonesian`),
      getJson(`${API_EN}/juz/${number}/en.pickthall`),
    ]);
    const ayahs = arabic.data?.ayahs;
    if (!Array.isArray(ayahs) || !Array.isArray(indonesian.data?.ayahs) || !Array.isArray(english.data?.ayahs)
      || ayahs.length !== indonesian.data.ayahs.length || ayahs.length !== english.data.ayahs.length) {
      throw new Error('Data ayat atau terjemahan juz tidak lengkap.');
    }
    const translationsMatch = ayahs.every((ayah, index) => (
      ayah.number === indonesian.data.ayahs[index].number
      && ayah.number === english.data.ayahs[index].number
      && ayah.numberInSurah === indonesian.data.ayahs[index].numberInSurah
      && ayah.numberInSurah === english.data.ayahs[index].numberInSurah
      && ayah.surah.number === indonesian.data.ayahs[index].surah.number
      && ayah.surah.number === english.data.ayahs[index].surah.number
    ));
    if (!translationsMatch) throw new Error('Urutan ayat dan terjemahan juz tidak cocok.');
    const chapterNumbers = [...new Set(ayahs.map((ayah) => ayah.surah.number))];
    const loadingText = document.querySelector('.skeleton-status');
    let loadedChapters = 0;
    const updateLoadingText = () => {
      if (loadingText && chapterNumbers.length > 1) loadingText.textContent = `Membuka juz... (${loadedChapters}/${chapterNumbers.length} surah)`;
    };
    updateLoadingText();
    const chapterData = await Promise.all(chapterNumbers.map((chapterNumber) => (
      getJson(`${API_ID}/surat/${chapterNumber}`).then((chapter) => {
        loadedChapters += 1;
        updateLoadingText();
        return chapter.data;
      })
    )));
    const chapters = new Map(chapterData.map((chapter) => [chapter.nomor, {
      name: chapter.namaLatin,
      ayat: new Map(chapter.ayat.map((ayah) => [ayah.nomorAyat, {
        text: ayah.teksArab,
        latin: ayah.teksLatin,
        audio: withKidsAudio(ayah.audio, chapter.nomor, ayah.nomorAyat),
      }])),
    }]));
    const matchingArabic = ayahs.map((ayah) => {
      const chapter = chapters.get(ayah.surah.number);
      const chapterAyah = chapter?.ayat.get(ayah.numberInSurah);
      if (!chapterAyah?.text) throw new Error(`Teks Arab ${ayah.surah.englishName} ayat ${ayah.numberInSurah} tidak tersedia.`);
      // Nama surah memakai ejaan Indonesia (EQuran.id) agar sama dengan daftar surah.
      return { ...ayah, ...chapterAyah, surahName: chapter.name || ayah.surah.englishName };
    });
    currentJuzData = { number, arabic: matchingArabic, indonesian: indonesian.data.ayahs, english: english.data.ayahs };
    let initialIndex = null;
    if (isNewJuz) {
      // Dibuka di posisi baca terakhir yang dilihat; bila tidak ada, di penanda bacaan terakhir.
      const lastJuz = readJson('nurquran-last-juz', null);
      const markIndex = lastJuz?.juz === number && Number.isInteger(lastJuz.index) ? lastJuz.index : null;
      const resume = readJson(RESUME_KEY, {});
      const resumeIndex = resumeIndexOfJuz(number);
      const useResume = resumeIndex !== null && (markIndex === null || (resume.at ?? 0) >= (lastJuz.at ?? 0));
      const savedIndex = useResume ? resumeIndex : markIndex;
      initialIndex = savedIndex === null ? 0 : Math.min(Math.max(savedIndex, 0), matchingArabic.length - 1);
      audioCurrentJuzIndex = initialIndex;
    }
    // Membuka juz tidak mengubah bacaan terakhir; hanya tombol penanda yang mengubahnya.
    await ensureScriptText();
    drawJuz(initialIndex);
  } catch (error) {
    app.innerHTML = shell(`<main class="error-page"><span class="eyebrow">GAGAL MEMUAT</span><h1>Juz belum tersedia.</h1><p>${navigator.onLine ? escapeHtml(error.message) : 'Juz ini belum tersimpan untuk dibaca offline.'}</p><a class="primary-button" href="/">Kembali ke daftar surah</a></main>`);
    bindShell();
  }
}

/* ---------- Potongan tampilan yang dipakai halaman surah dan juz ---------- */

function ayahEndMarkup(number) {
  return `<span class="ayah-end ayah-orn${number >= 100 ? ' d3' : ''}" aria-label="Ayat ${number}">${toArabicNumerals(number)}</span>`;
}

// Kata terakhir dan nomor ayat dibungkus tanpa jeda baris, agar nomor ayat tidak turun sendirian ke baris baru.
function withAyahEnd(html, number) {
  const box = document.createElement('span');
  box.innerHTML = html;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let splitNode = null;
  let splitOffset = 0;
  let seenWord = false;
  for (let index = nodes.length - 1; index >= 0 && !splitNode; index -= 1) {
    const text = nodes[index].textContent;
    for (let offset = text.length - 1; offset >= 0; offset -= 1) {
      // Tanda waqaf yang berdiri sendiri (mis. ۙ atau ۔) dihitung bagian dari kata sebelumnya.
      if (!/[\s۔]/.test(text[offset]) && !isArabicMark(text[offset])) seenWord = true;
      else if (seenWord) {
        splitNode = nodes[index];
        splitOffset = offset + 1;
        break;
      }
    }
  }
  const range = document.createRange();
  if (splitNode) range.setStart(splitNode, splitOffset);
  else range.setStart(box, 0);
  range.setEnd(box, box.childNodes.length);
  const tail = document.createElement('span');
  tail.className = 'ayah-tail';
  tail.append(range.extractContents());
  tail.insertAdjacentHTML('beforeend', ayahEndMarkup(number));
  box.append(tail);
  return box.innerHTML;
}

function arabicMarkup(text, key = '') {
  return preferences.tajwid ? tajwidHtml(text, key) : escapeHtml(text);
}

// Bilah alat baca. Di mode Baca bilah ini menempel di atas layar saat digulir, menampilkan posisi ayat,
// garis progres, dan tombol untuk melompat ke ayat (surah) atau ke surah (juz).
function readingToolsMarkup(isMushaf) {
  const hasTranslations = preferences.indonesia || preferences.english;
  const title = currentSurah ? currentSurah.namaLatin : `Juz ${currentJuzData?.number ?? ''}`;
  return `<section class="reading-tools" id="reading-tools">
    <div class="reading-modes" role="group" aria-label="Mode tampilan"><button class="mode-button ${!isMushaf ? 'selected' : ''}" data-reading-mode="standard" aria-pressed="${!isMushaf}">Baca</button><button class="mode-button ${isMushaf ? 'selected' : ''}" data-reading-mode="mushaf" aria-pressed="${isMushaf}">Mushaf</button></div>
    ${isMushaf ? '' : `<div class="reading-position">
      <button type="button" class="position-button" id="position-button" aria-expanded="false" aria-controls="jump-panel" title="${currentSurah ? 'Lompat ke ayat' : 'Lompat ke surah'}"><span class="position-title">${escapeHtml(title)}</span><span class="position-count" id="position-count">${currentSurah ? `Ayat 1/${currentSurah.ayat.length}` : ''}</span>${icon('chevronDown')}</button>
      <div class="jump-panel" id="jump-panel" hidden>${jumpPanelMarkup()}</div>
    </div>`}
    <div class="tool-group">
      <button type="button" id="tajwid-toggle" class="chip ${preferences.tajwid ? 'toggle-on' : ''}" aria-pressed="${preferences.tajwid}" title="Warna tajwid">${icon('droplet')}<span>Tajwid</span></button>
      <button type="button" id="hafalan-toggle" class="chip ${preferences.hideArabic ? 'toggle-on' : ''}" aria-pressed="${preferences.hideArabic}" title="Sembunyikan teks Arab untuk menguji hafalan">${icon(preferences.hideArabic ? 'eyeOff' : 'eye')}<span>Hafalan</span></button>
      ${!isMushaf && hasTranslations ? `<button type="button" id="translation-toggle" class="chip ${translationsHidden ? '' : 'toggle-on'}" aria-pressed="${!translationsHidden}" title="Tampilkan atau sembunyikan terjemahan">${icon('book')}<span>Terjemahan</span></button>` : ''}
      <button type="button" class="chip" data-open-tools title="Audio, hafalan, dan tampilan">${icon('sliders')}<span>Alat</span></button>
    </div>
    ${isMushaf ? '' : '<span class="reading-progress" aria-hidden="true"><span id="reading-progress-bar"></span></span>'}
  </section>
  <p class="hafalan-hint">${icon('eyeOff')}<span>Mode hafalan aktif: teks Arab disamarkan. Ketuk ayat untuk mengintip.</span></p>`;
}

function jumpPanelMarkup() {
  if (currentSurah) {
    const total = currentSurah.ayat.length;
    return `<form class="jump-form" id="jump-form"><label for="jump-input">Ke ayat</label><input id="jump-input" type="number" inputmode="numeric" min="1" max="${total}" placeholder="1–${total}" required><button type="submit">Buka</button></form>`;
  }
  if (!currentJuzData) return '';
  const chapters = currentJuzData.arabic
    .map((ayah, index) => ({ ayah, index }))
    .filter(({ ayah, index }) => index === 0 || ayah.surah.number !== currentJuzData.arabic[index - 1].surah.number);
  return `<span class="jump-label">Lompat ke surah</span><div class="jump-chips">${chapters.map(({ ayah, index }) => (
    `<button type="button" data-jump-index="${index}">${escapeHtml(ayah.surahName)}${ayah.numberInSurah > 1 ? ` <small>ayat ${ayah.numberInSurah}</small>` : ''}</button>`
  )).join('')}</div>`;
}

// Terjemahan bisa disembunyikan sementara (selama aplikasi terbuka) dari bilah alat.
let translationsHidden = false;
let readingPositionCleanup = null;

function scrollToVerse(node) {
  if (!node) return;
  const offset = () => (document.querySelector('#reading-tools')?.offsetHeight ?? 0) + 14;
  const distance = node.getBoundingClientRect().top - offset();
  // Lompatan jauh langsung (animasi panjang hanya melelahkan dan melewati banyak ayat yang belum ditata).
  const behavior = Math.abs(distance) > window.innerHeight * 2 ? 'auto' : 'smooth';
  window.scrollTo({ top: distance + window.scrollY, behavior });
  // Ayat yang dilewati baru ditata saat terlihat (content-visibility), sehingga tingginya bisa berbeda dari
  // perkiraan dan tujuan bergeser. Setelah gulir selesai, posisinya dirapikan sekali lagi.
  let done = false;
  const correct = () => {
    if (done || !node.isConnected) return;
    done = true;
    const drift = node.getBoundingClientRect().top - offset();
    if (Math.abs(drift) > 4) window.scrollBy({ top: drift, behavior: 'auto' });
  };
  const userTookOver = () => { done = true; };
  ['wheel', 'touchstart', 'keydown'].forEach((type) => window.addEventListener(type, userTookOver, { once: true, passive: true }));
  window.addEventListener('scrollend', correct, { once: true });
  setTimeout(() => {
    correct(); // browser tanpa event scrollend
    ['wheel', 'touchstart', 'keydown'].forEach((type) => window.removeEventListener(type, userTookOver));
  }, 1200);
}

function jumpToAyah(ayah) {
  const range = currentRange();
  if (ayah < range.start || ayah > range.end) {
    activeVerseRange = { start: 1, end: currentSurah.ayat.length };
    drawReader(ayah, { scroll: false });
  }
  scrollToVerse(verseNode(ayah));
}

function bindReadingPosition() {
  readingPositionCleanup?.();
  readingPositionCleanup = null;
  const bar = document.querySelector('#reading-tools');
  const button = document.querySelector('#position-button');
  const translationToggle = document.querySelector('#translation-toggle');
  translationToggle?.addEventListener('click', () => {
    translationsHidden = !translationsHidden;
    document.querySelector('.reader-page')?.classList.toggle('hide-translations', translationsHidden);
    translationToggle.classList.toggle('toggle-on', !translationsHidden);
    translationToggle.setAttribute('aria-pressed', String(!translationsHidden));
  });
  if (!bar || !button) return;
  const panel = document.querySelector('#jump-panel');
  const count = document.querySelector('#position-count');
  const progress = document.querySelector('#reading-progress-bar');
  let verses = [...document.querySelectorAll('.verse-list > .verse')];
  // Ayat surah panjang ditambahkan bertahap (lihat queueRemainingVerses).
  const onVersesAppended = () => { verses = [...document.querySelectorAll('.verse-list > .verse')]; };
  const total = currentSurah ? currentSurah.ayat.length : currentJuzData.arabic.length;
  let frame = 0;
  let lastFound = null;
  // Progres tilawah: ayat yang sudah digulir lewat (bukan lompatan jauh) dihitung terbaca.
  const recordPassed = (from, to) => {
    const refs = verses.slice(from, to).map((node) => verseRefOf(node)).filter(Boolean);
    if (refs.length) recordAyahsRead(refs);
  };
  const update = () => {
    frame = 0;
    if (!bar.isConnected || !verses.length) return;
    const barRect = bar.getBoundingClientRect();
    bar.classList.toggle('is-stuck', window.scrollY > 0 && barRect.top <= 1);
    // Ayat yang sedang dibaca: ayat pertama yang bagian bawahnya masih di bawah bilah alat.
    const line = barRect.bottom + 24;
    let low = 0;
    let high = verses.length - 1;
    let found = verses.length - 1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (verses[middle].getBoundingClientRect().bottom > line) {
        found = middle;
        high = middle - 1;
      } else {
        low = middle + 1;
      }
    }
    if (lastFound !== null && found > lastFound && found - lastFound <= 12) recordPassed(lastFound, found);
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8;
    if (atBottom && lastFound !== null && found >= lastFound && verses.length - found <= 3) recordPassed(found, verses.length);
    lastFound = found;
    const verse = verses[found];
    let position;
    if (currentSurah) {
      position = Number(verse.dataset.ayah);
      count.textContent = `Ayat ${position}/${total}`;
    } else {
      const index = Number(verse.dataset.juzAyah);
      const ayah = currentJuzData.arabic[index];
      position = index + 1;
      count.textContent = `${ayah.surahName} ${ayah.numberInSurah}`;
    }
    progress.style.width = `${Math.min(100, (position / total) * 100)}%`;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const close = () => {
    panel.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };
  const onDocumentClick = (event) => {
    if (!panel.hidden && !event.target.closest('.reading-position')) close();
  };
  const onKey = (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      close();
      button.focus();
    }
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  document.addEventListener('click', onDocumentClick);
  document.addEventListener('keydown', onKey);
  document.addEventListener('verses-appended', onVersesAppended);
  readingPositionCleanup = () => {
    document.removeEventListener('verses-appended', onVersesAppended);
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', schedule);
    document.removeEventListener('click', onDocumentClick);
    document.removeEventListener('keydown', onKey);
  };
  update();
  button.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) panel.querySelector('input, button')?.focus();
  });
  panel.querySelector('#jump-form')?.addEventListener('submit', (event) => {
    event.preventDefault();
    const ayah = Number(panel.querySelector('#jump-input').value);
    if (!Number.isInteger(ayah) || ayah < 1 || ayah > total) return;
    close();
    jumpToAyah(ayah);
  });
  panel.querySelectorAll('[data-jump-index]').forEach((chip) => chip.addEventListener('click', () => {
    close();
    scrollToVerse(document.querySelector(`.juz-verse[data-juz-ayah="${chip.dataset.jumpIndex}"]`));
  }));
}

// ---------- Sampul surah/juz, basmalah, dan navigasi bawah ----------

const MEDALLION_SVG = '<svg class="medallion-svg" viewBox="0 0 200 200" aria-hidden="true"><rect x="36" y="36" width="128" height="128" rx="12"/><rect x="36" y="36" width="128" height="128" rx="12" transform="rotate(45 100 100)"/><circle cx="100" cy="100" r="72"/><circle cx="100" cy="100" r="64"/></svg>';

// Basmalah mengikuti tulisan yang dipilih (huruf dan rasm).
const BASMALAH_TEXT = { kemenag: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ', madinah: 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ' };

function basmalahMarkup() {
  return `<div class="basmalah" lang="ar" dir="rtl"><span class="basmalah-ornament" aria-hidden="true"></span><span class="basmalah-text">${BASMALAH_TEXT[preferences.script] ?? BASMALAH_TEXT.kemenag}</span><span class="basmalah-ornament" aria-hidden="true"></span></div>`;
}

function juzOfAyah(surah, ayah) {
  let juz = 1;
  JUZ_INFO.forEach(([start], index) => {
    const [startSurah, startAyah] = start.split(':').map(Number);
    if (startSurah < surah || (startSurah === surah && startAyah <= ayah)) juz = index + 1;
  });
  return juz;
}

function surahCoverMarkup(meta, summary) {
  const isMakki = String(meta.tempatTurun).toLowerCase().includes('mekah');
  const juzStart = juzOfAyah(meta.nomor, 1);
  const juzEnd = juzOfAyah(meta.nomor, meta.jumlahAyat);
  return `<section class="surah-hero surah-cover">
    <div class="surah-hero-meta"><span class="eyebrow">SURAH KE-${meta.nomor}</span><h1>${escapeHtml(meta.namaLatin)}</h1><p class="surah-meaning">${escapeHtml(meta.arti || '')}</p>
      <div class="surah-tags"><span class="place-tag ${isMakki ? 'makki' : 'madani'}">${isMakki ? 'Makkiyah' : 'Madaniyah'}</span><span class="hero-tag">${meta.jumlahAyat} ayat</span><span class="hero-tag">Juz ${juzStart === juzEnd ? juzStart : `${juzStart}–${juzEnd}`}</span><span class="hero-tag" id="hero-pages" hidden></span><span class="hero-tag" id="hero-order" hidden></span></div>
      ${summary ? `<div class="surah-summary"><span class="summary-label">GAMBARAN SURAH</span><p class="summary-copy">${escapeHtml(summary)}</p><button class="summary-expand" type="button" aria-expanded="false"><span>Baca selengkapnya</span>${icon('chevronDown')}</button></div>` : ''}
    </div>
    <div class="surah-medallion">${MEDALLION_SVG}<span class="medallion-name">${surahCalligraphy(meta.nomor, meta.nama)}</span></div>
  </section>`;
}

// Panjang kaligrafi nama surah berbeda-beda: perkecil bila lebih lebar dari bagian dalam medali.
function fitMedallionName() {
  const name = document.querySelector('.surah-medallion .surah-calligraphy');
  if (!name) return;
  const apply = () => {
    if (!name.isConnected) return;
    name.style.fontSize = '';
    const available = name.closest('.surah-medallion').clientWidth * 0.64;
    const width = name.getBoundingClientRect().width;
    if (width > available) name.style.fontSize = `${((parseFloat(getComputedStyle(name).fontSize) * available) / width).toFixed(1)}px`;
  };
  if (document.fonts?.load) document.fonts.load('40px SurahNames').then(apply, apply);
  else apply();
}

// Halaman mushaf dan urutan turun surah dari QuranCDN (data yang sama dipakai mode Mushaf, jadi biasanya sudah tersimpan).
function loadSurahCoverDetails(number) {
  getJson(`${API_QURAN_CDN}/chapters?language=id`).then(({ chapters }) => {
    const chapter = chapters?.find((item) => item.id === number);
    const pages = document.querySelector('#hero-pages');
    const order = document.querySelector('#hero-order');
    if (!chapter || !pages || currentSurah?.nomor !== number) return;
    const [start, end] = chapter.pages ?? [];
    if (start) {
      pages.textContent = start === end ? `Hal. ${start}` : `Hal. ${start}–${end}`;
      pages.hidden = false;
    }
    if (chapter.revelation_order) {
      order.textContent = `Urutan turun ke-${chapter.revelation_order}`;
      order.hidden = false;
    }
  }).catch(() => {});
}

function juzCoverMarkup(number, arabic) {
  const first = arabic[0];
  const last = arabic[arabic.length - 1];
  const chapterCount = new Set(arabic.map((ayah) => ayah.surah.number)).size;
  const startPage = number === 1 ? 1 : 2 + (number - 1) * 20;
  const endPage = number === 30 ? 604 : 1 + number * 20;
  return `<section class="juz-hero surah-cover">
    <div class="surah-hero-meta"><span class="eyebrow">BACAAN PER JUZ</span><h1>Juz ${number}</h1><p class="surah-meaning">${escapeHtml(first.surahName)} ${first.numberInSurah} — ${escapeHtml(last.surahName)} ${last.numberInSurah}</p>
      <div class="surah-tags"><span class="hero-tag">${arabic.length} ayat</span><span class="hero-tag">${chapterCount} surah</span><span class="hero-tag">Hal. ${startPage}–${endPage}</span></div>
    </div>
    <div class="surah-medallion">${MEDALLION_SVG}<span lang="ar" dir="rtl">${escapeHtml(JUZ_INFO[number - 1]?.[2] ?? '')}</span></div>
  </section>`;
}

// arabicHtml: HTML yang sudah aman (kaligrafi nama surah atau nama juz yang di-escape).
function pagerCardMarkup(direction, href, caption, title, arabicHtml) {
  const isNext = direction === 'next';
  return `<a class="pager-card${isNext ? ' next-surah' : ''}" ${href ? `href="${href}"` : 'aria-disabled="true"'}>
    <span class="pager-caption">${isNext ? '' : icon('chevronLeft')}${caption}${isNext ? icon('chevronRight') : ''}</span>
    <strong>${escapeHtml(title)}</strong>${arabicHtml ? `<span class="pager-arabic" lang="ar" dir="rtl">${arabicHtml}</span>` : ''}
  </a>`;
}

function choiceRowMarkup(label, key, values) {
  const current = Number(preferences[key]);
  return `<div class="choice-row"><span>${label}</span><div class="choice-group" role="group" aria-label="${label}">${values.map((value) => (
    `<button type="button" data-choice="${key}" data-value="${value}" class="${current === value ? 'selected' : ''}" aria-pressed="${current === value}">${String(value).replace('.', ',')}×</button>`
  )).join('')}</div></div>`;
}

function reciterOptionsMarkup() {
  return RECITERS.map((reciter) => `<option value="${reciter.id}" ${preferences.qari === reciter.id ? 'selected' : ''}>${reciter.name}</option>`).join('');
}

const MUSHAF_SIZES = [['small', 'A−', 'Kecil'], ['medium', 'A', 'Sedang'], ['large', 'A+', 'Besar'], ['xlarge', 'A++', 'Sangat besar']];

function mushafSizeButtonsMarkup() {
  return MUSHAF_SIZES.map(([size, label, title]) => `<button type="button" data-size="${size}" class="${preferences.mushafSize === size ? 'selected' : ''}" aria-pressed="${preferences.mushafSize === size}" title="${title}">${label}</button>`).join('');
}

// Penggeser ukuran teks Arab dan terjemahan/latin; dipakai di Alat baca dan Pengaturan.
const TEXT_SIZE_CONTROLS = [
  ['arabicLevel', 'Teks Arab', ARABIC_LEVELS, '<span lang="ar" dir="rtl">ب</span>'],
  ['translationLevel', 'Terjemahan & latin', TRANSLATION_LEVELS, 'A'],
];

function textSizeValueText(key) {
  const levels = key === 'arabicLevel' ? ARABIC_LEVELS : TRANSLATION_LEVELS;
  return `${preferences[key]} / ${levels.length}`;
}

function textSizeControlsMarkup() {
  return TEXT_SIZE_CONTROLS.map(([key, label, levels, glyph]) => `<div class="size-slider-row">
      <div class="size-slider-head"><span>${escapeHtml(label)}</span><output data-text-size-value="${key}">${textSizeValueText(key)}</output></div>
      <div class="size-slider"><span class="size-glyph small" aria-hidden="true">${glyph}</span><input type="range" min="1" max="${levels.length}" step="1" value="${preferences[key]}" data-text-size="${key}" aria-label="Ukuran ${escapeHtml(label.toLowerCase())}" aria-valuetext="Tingkat ${preferences[key]} dari ${levels.length}"><span class="size-glyph big" aria-hidden="true">${glyph}</span></div>
    </div>`).join('');
}

// Contoh ayat di Pengaturan: langsung berubah saat penggeser digeser.
function textSizePreviewMarkup() {
  return `<div class="size-preview" aria-hidden="true">
    <span class="size-preview-label">Contoh</span>
    <p class="arabic-text" lang="ar" dir="rtl">اَلْحَمْدُ لِلّٰهِ رَبِّ الْعٰلَمِيْنَۙ</p>
    <p class="latin-text">al-ḥamdu lillāhi rabbil-‘ālamīn</p>
    <div class="translation"><p>Segala puji bagi Allah, Tuhan seluruh alam.</p></div>
  </div>`;
}

function toolsSheetMarkup({ juz = false, range = null, total = 0 } = {}) {
  const isMushaf = preferences.readingMode === 'mushaf';
  const rangeSection = juz ? '' : `<section class="sheet-section"><h3>Pilih ayat</h3>
      <form class="verse-range-form" id="verse-range-form"><label>Dari<input id="range-start" type="number" inputmode="numeric" min="1" max="${total}" value="${range.start}" required></label><label>Sampai<input id="range-end" type="number" inputmode="numeric" min="1" max="${total}" value="${range.end}" required></label><button class="range-submit" type="submit">Tampilkan</button><button class="range-reset" id="range-reset" type="button">Semua ayat</button><span class="range-error" id="range-error" role="status" aria-live="polite"></span></form>
    </section>`;
  return `<dialog id="tools-sheet" class="sheet" aria-label="Alat baca">
    <div class="sheet-head"><div><span class="eyebrow">ALAT BACA</span><h2>Audio &amp; hafalan</h2></div><button type="button" class="icon-button" data-close-sheet aria-label="Tutup">${icon('close')}</button></div>
    <section class="sheet-section"><h3>Audio</h3>
      <label class="sheet-field"><span>Qari</span><select id="${juz ? 'juz-qari-select' : 'qari-select'}">${reciterOptionsMarkup()}</select></label>
      <small id="${juz ? 'juz-qari-note' : 'qari-sync-note'}" class="qari-sync-note"></small>
      ${choiceRowMarkup('Kecepatan', 'playbackRate', SPEED_OPTIONS)}
    </section>
    <section class="sheet-section"><h3>Hafalan</h3>
      ${choiceRowMarkup('Ulangi tiap ayat', 'repeatAyah', REPEAT_AYAH_OPTIONS)}
      ${juz ? '' : choiceRowMarkup('Ulangi rentang', 'repeatRange', REPEAT_RANGE_OPTIONS)}
      ${juz ? '' : '<small class="sheet-note">Ulangi tiap ayat tidak berlaku untuk qari “sinkron kata”. Atur rentang di bagian Pilih ayat.</small>'}
      <label class="sheet-toggle"><span><strong>Sembunyikan teks Arab</strong><small>Ketuk ayat untuk mengintip. Cocok untuk menguji hafalan.</small></span><input type="checkbox" id="hafalan-check" ${preferences.hideArabic ? 'checked' : ''}></label>
    </section>
    <section class="sheet-section offline-section" id="offline-audio" aria-live="polite"></section>
    ${rangeSection}
    <section class="sheet-section"><h3>Tampilan</h3>
      <div class="choice-row"><span>Tulisan Arab</span><div class="choice-group script-group" role="group" aria-label="Tulisan Arab">${scriptButtonsMarkup()}</div></div>
      ${isMushaf
    ? `<div class="choice-row"><span>Ukuran huruf mushaf</span><div class="choice-group" role="group" aria-label="Ukuran huruf mushaf">${mushafSizeButtonsMarkup()}</div></div>
      <small class="sheet-note">A− dan A: 15 baris persis mushaf cetak (A− di layar lebar: dua halaman pas setinggi layar). A+ dan A++: huruf lebih besar, baris mengalir, isi tiap halaman tetap sama.</small>`
    : textSizeControlsMarkup()}
      ${tajwidLegendMarkup()}
      <button type="button" class="text-button sheet-more" data-open-settings>${icon('settings')}<span>Terjemahan &amp; Latin</span>${icon('chevronRight')}</button>
    </section>
  </dialog>`;
}

function playerMarkup(prefix, status) {
  return `<section class="audio-player" aria-label="Pemutar audio">
    <div class="audio-transport">
      <button type="button" class="audio-skip" id="${prefix}audio-previous" aria-label="Ayat sebelumnya" title="Ayat sebelumnya">${icon('prev')}</button>
      <button type="button" class="audio-play" id="${prefix}audio-play" aria-label="Putar audio" title="Putar atau jeda" data-state="paused">${icon('play')}</button>
      <button type="button" class="audio-skip" id="${prefix}audio-next" aria-label="Ayat berikutnya" title="Ayat berikutnya">${icon('next')}</button>
    </div>
    <div class="audio-timeline">
      <div class="audio-status-row"><span id="${prefix}audio-status">${escapeHtml(status)}</span><span id="${prefix}audio-time">0:00 / 0:00</span></div>
      <input id="${prefix}audio-seek" type="range" min="0" max="100" value="0" aria-label="Posisi audio">
      <button type="button" class="audio-qari" data-open-tools>${icon('headphones')}<span class="audio-qari-name"></span></button>
    </div>
    <button type="button" class="audio-tools" data-open-tools aria-label="Audio, hafalan, dan tampilan" title="Alat baca">${icon('sliders')}</button>
  </section>`;
}

function translationsMarkup(indonesian, english, extraClass = 'translations') {
  if (!preferences.indonesia && !preferences.english) return '';
  return `<div class="${extraClass}">
    ${preferences.indonesia ? `<div class="translation"><span class="translation-label">INDONESIA</span><p>${escapeHtml(indonesian)}</p></div>` : ''}
    ${preferences.english ? `<div class="translation english"><span class="translation-label">PICKTHALL</span><p>${escapeHtml(english || 'Terjemahan Inggris tidak tersedia saat ini.')}</p></div>` : ''}
  </div>`;
}

// Nomor ayat dalam bingkai bintang; label "Terakhir dibaca" hanya tampil pada ayat yang ditandai.
function verseBadgeMarkup(ayahNumber, surahLabel = '') {
  return `<span class="verse-ident"><span class="verse-badge" role="img" aria-label="Ayat ${ayahNumber}">${STAR_BADGE}<b>${ayahNumber}</b></span>${surahLabel ? `<span class="verse-label">${escapeHtml(surahLabel)}</span>` : ''}<span class="last-read-tag">${icon('bookmarkFilled')}Terakhir dibaca</span></span>`;
}

function saveButtonMarkup(surah, ayah, label) {
  const saved = Boolean(getSavedItem(surah, ayah));
  return `<button type="button" class="ayah-action save-action${saved ? ' is-saved' : ''}" data-save-ayah="${ayahKey(surah, ayah)}" aria-label="Simpan ${label} ke koleksi" title="Simpan ke koleksi">${icon(saved ? 'heartFilled' : 'heart')}</button>`;
}

function verseActionsMarkup({ playAttr, bookmarkAttr, shareAttr, label, isLastRead, saveRef }) {
  return `<div class="verse-actions">
    <button type="button" class="ayah-play" ${playAttr} aria-label="Putar ${label}" title="Putar">${icon('play')}</button>
    ${saveRef ? saveButtonMarkup(saveRef[0], saveRef[1], label) : ''}
    <button type="button" class="ayah-action" ${bookmarkAttr} aria-label="Tandai ${label} sebagai bacaan terakhir" title="Tandai bacaan terakhir">${icon(isLastRead ? 'bookmarkFilled' : 'bookmark')}</button>
    <button type="button" class="ayah-action" ${shareAttr} aria-label="Bagikan ${label} sebagai gambar" title="Bagikan sebagai gambar">${icon('share')}</button>
  </div>`;
}

function verseMarkup(verse, english, isLastRead = false, synchronizedWords = null) {
  const index = verse.nomorAyat;
  const arabic = synchronizedWords
    ? renderSynchronizedWords(synchronizedWords, verse.teksArab, `${currentSurah.nomor}:${index}`)
    : arabicMarkup(quranText(currentSurah.nomor, index, verse.teksArab), `${currentSurah.nomor}:${index}`);
  if (preferences.readingMode === 'mushaf') return mushafVerseMarkup(index, arabic);
  return `<article class="verse ${isLastRead ? 'last-read' : ''}" data-ayah="${index}" id="ayah-${index}">
    <div class="verse-heading">${verseBadgeMarkup(index)}${verseActionsMarkup({
      playAttr: `data-play-ayah="${index}"`, bookmarkAttr: `data-bookmark="${index}"`, shareAttr: `data-share-ayah="${index}"`, label: `ayat ${index}`, isLastRead, saveRef: [currentSurah.nomor, index],
    })}</div>
    <p class="arabic-text" lang="ar" dir="rtl">${withAyahEnd(arabic, index)}</p>
    ${preferences.latin ? `<p class="latin-text">${escapeHtml(verse.teksLatin)}</p>` : ''}
    ${translationsMarkup(verse.teksIndonesia, english?.text)}
    <div class="tafsir" id="tafsir-${index}"><button type="button" class="tafsir-toggle" data-tafsir="${index}" aria-expanded="false">${icon('book')}<span>Tafsir</span>${icon('chevronDown')}</button><div class="tafsir-copy" hidden></div></div>
  </article>`;
}

function mushafVerseMarkup(index, arabic, id = `ayah-${index}`, juzIndex = null) {
  const ornClass = `mushaf-ayah-number ayah-orn${index >= 100 ? ' d3' : ''}`;
  const ayahNumber = juzIndex !== null
    ? `<button type="button" class="${ornClass}" data-play-juz-ayah="${juzIndex}" aria-label="Putar ayat ${index}" title="Putar ayat ${index}">${toArabicNumerals(index)}</button>`
    : `<button type="button" class="${ornClass}" data-play-ayah="${index}" aria-label="Putar ayat ${index}" title="Putar ayat ${index}">${toArabicNumerals(index)}</button>`;
  const dataAyah = juzIndex !== null ? `data-juz-ayah="${juzIndex}"` : `data-ayah="${index}"`;
  const juzClass = juzIndex !== null ? ' juz-verse' : '';
  return `<article class="verse mushaf-verse${juzClass}" ${dataAyah} id="${escapeHtml(id)}"><p class="arabic-text" lang="ar" dir="rtl">${arabic}\u2060${ayahNumber}</p></article>`;
}

/* ---------- Mushaf per halaman (seperti Al-Qur'an cetak) ---------- */

const KEMENAG_FONT = 'LPMQ';

// Ukuran huruf "kecil" di layar lebar: satu pasang halaman pas setinggi layar. Lainnya: selebar halaman.
const MUSHAF_REFLOW_SCALE = { large: 1.4, xlarge: 1.75 };

function mushafFitOptions() {
  return { fitHeight: preferences.mushafSize === 'small', reflowScale: MUSHAF_REFLOW_SCALE[preferences.mushafSize] ?? 0 };
}

// Pilihan ukuran huruf mushaf hanya relevan saat sedang membaca dalam mode Mushaf.
function inMushafReader() {
  return preferences.readingMode === 'mushaf' && Boolean(currentSurah || currentJuzData) && Boolean(document.querySelector('.reader-page'));
}

// Penggeser ukuran teks: cukup ganti variabel CSS (tanpa menggambar ulang halaman), lalu jaga
// ayat yang sedang dibaca tetap di posisi layar yang sama.
let textSizeSaveTimer = null;
function setTextSize(key, value) {
  const levels = key === 'arabicLevel' ? ARABIC_LEVELS : TRANSLATION_LEVELS;
  const level = clampLevel(Number(value), levels, preferences[key]);
  if (level === preferences[key]) return;
  const anchor = [...document.querySelectorAll('.verse-list .verse, #almatsurat-list .almatsurat-card, #arbain-list .arbain-card')].find((node) => node.offsetParent && node.getBoundingClientRect().bottom > window.innerHeight / 3);
  const anchorTop = anchor?.getBoundingClientRect().top;
  preferences[key] = level;
  applyTextSizes();
  if (anchor) window.scrollBy(0, anchor.getBoundingClientRect().top - anchorTop);
  document.querySelectorAll(`[data-text-size="${key}"]`).forEach((input) => {
    if (Number(input.value) !== level) input.value = String(level);
    input.setAttribute('aria-valuetext', `Tingkat ${level} dari ${levels.length}`);
  });
  document.querySelectorAll(`[data-text-size-value="${key}"]`).forEach((output) => { output.textContent = textSizeValueText(key); });
  clearTimeout(textSizeSaveTimer);
  textSizeSaveTimer = setTimeout(savePreferences, 250);
}

document.addEventListener('input', (event) => {
  const input = event.target.closest?.('[data-text-size]');
  if (input) setTextSize(input.dataset.textSize, input.value);
});

function setMushafSize(size) {
  preferences.mushafSize = size;
  savePreferences();
  refreshView();
}

function mushafKey() {
  if (currentSurah) return `s${currentSurah.nomor}-${preferences.script}`;
  if (currentJuzData) return `j${currentJuzData.number}-${preferences.script}`;
  return '';
}

function juzAyahKey(index) {
  const ayah = currentJuzData?.arabic[index];
  return ayah ? `${ayah.surah.number}:${ayah.numberInSurah}` : '';
}

async function ensureMushafLayout() {
  const key = mushafKey();
  if (mushafLayout?.key === key) return mushafLayout;
  const source = currentSurah ? { chapter: currentSurah.nomor } : { juz: currentJuzData.number };
  const kemenag = preferences.script === 'kemenag';
  const [madinahPages, , list] = await Promise.all([
    loadMushafLayout(source, getJson),
    // Ukuran huruf dihitung dari lebar kata, jadi huruf mushaf harus sudah dimuat.
    document.fonts?.load(`20px "${kemenag ? KEMENAG_FONT : MUSHAF_FONT}"`).catch(() => null),
    // Nama Arab surah dari QuranCDN: ejaannya bersih (data EQuran memuat tanda Qur'ani dan satu nama rusak).
    getJson(`${API_QURAN_CDN}/chapters?language=id`).then((result) => result.chapters),
  ]);
  const surahInfo = new Map(list.map((chapter) => [chapter.id, { nama: chapter.name_arabic, jumlahAyat: chapter.verses_count }]));
  let pages = madinahPages;
  let basmalah;
  if (kemenag) {
    // Teks Kemenag untuk semua surah yang tampil di halaman-halaman ini (termasuk halaman pasangan).
    const surahNumbers = new Set([1]);
    for (const page of pages) for (const words of page.lines.values()) for (const word of words) surahNumbers.add(word.surah);
    const chapters = await Promise.all([...surahNumbers].map((number) => (
      number === currentSurah?.nomor
        ? currentSurah
        : getJson(`${API_ID}/surat/${number}`).then((result) => result.data).catch(() => null)
    )));
    const textByKey = new Map();
    for (const chapter of chapters) for (const ayah of chapter?.ayat ?? []) textByKey.set(`${chapter.nomor}:${ayah.nomorAyat}`, ayah.teksArab);
    pages = applyKemenagText(pages, textByKey);
    basmalah = textByKey.get('1:1');
  }
  const layout = { key, pages, surahInfo, basmalah };
  if (mushafKey() === key) mushafLayout = layout;
  return layout;
}

// Halaman mushaf menggantikan teks bersambung. Teks bersambung tetap disiapkan lebih dulu sebagai
// cadangan bila data halaman belum bisa dimuat (misalnya offline sebelum pernah dibuka).
function mountMushaf(targetKey) {
  const wrap = document.querySelector('.mushaf-book-wrap');
  if (!wrap) return;
  const key = mushafKey();
  const render = (layout) => {
    if (!wrap.isConnected || mushafKey() !== key || preferences.readingMode !== 'mushaf') return;
    const juzIndexByKey = currentJuzData
      ? new Map(currentJuzData.arabic.map((ayah, index) => [`${ayah.surah.number}:${ayah.numberInSurah}`, index]))
      : null;
    const lastReadKey = currentSurah
      ? `${currentSurah.nomor}:${lastReadAyahOfCurrentSurah() ?? ''}`
      : juzAyahKey(lastReadIndexOfCurrentJuz());
    wrap.classList.remove('verse-list', 'loading');
    wrap.closest('.reader-page')?.classList.add('has-book');
    wrap.innerHTML = mushafBookMarkup(layout.pages, {
      surahInfo: layout.surahInfo,
      wordHtml: (text, word) => (preferences.tajwid ? tajwidWordHtml(text, word) : escapeHtml(text)),
      endAttrs: (word) => {
        if (currentSurah) return word.surah === currentSurah.nomor ? 'data-mark-ayah' : null;
        return juzIndexByKey.has(word.key) ? 'data-mark-ayah' : null;
      },
      lastReadKey,
      reflow: Boolean(MUSHAF_REFLOW_SCALE[preferences.mushafSize]),
      script: preferences.script,
      basmalah: layout.basmalah,
    });
    wrap.insertAdjacentHTML('afterbegin', mushafHintMarkup());
    wrap.querySelector('[data-mushaf-hint-close]')?.addEventListener('click', dismissMushafHint);
    const book = wrap.querySelector('.mushaf-book');
    fitMushafBook(book, mushafFitOptions());
    const kept = mushafPage?.key === key ? book.querySelector(`.mushaf-page[data-page="${mushafPage.page}"]`) : null;
    const target = kept
      ?? book.querySelector(`[data-key="${targetKey}"]`)?.closest('.mushaf-page')
      ?? book.querySelector('.mushaf-page:not(.placeholder)');
    scrollBookToPage(book, target);
    bindMushaf(wrap, book, juzIndexByKey);
    updateAudioUi();
    // Ukuran huruf dihitung dari lebar kata, jadi hitung ulang setelah font Al-Qur'an selesai dimuat.
    if (document.fonts && document.fonts.status !== 'loaded') {
      document.fonts.ready.then(() => {
        if (!book.isConnected) return;
        const page = mushafPage?.page;
        fitMushafBook(book, mushafFitOptions());
        scrollBookToPage(book, book.querySelector(`.mushaf-page[data-page="${page}"]`));
      });
    }
  };
  if (mushafLayout?.key === key) {
    render(mushafLayout);
    return;
  }
  ensureMushafLayout().then(render).catch(() => {
    if (!wrap.isConnected) return;
    wrap.classList.remove('loading');
    wrap.insertAdjacentHTML('afterbegin', '<p class="mushaf-fallback-note">Tampilan halaman mushaf perlu internet saat pertama kali dibuka. Sementara ditampilkan teks bersambung.</p>');
  });
}

let mushafReadTimer = null;

function verseRefOf(node) {
  if (currentSurah && node.dataset.ayah) return [currentSurah.nomor, Number(node.dataset.ayah)];
  if (currentJuzData && node.dataset.juzAyah) {
    const ayah = currentJuzData.arabic[Number(node.dataset.juzAyah)];
    return ayah ? [ayah.surah.number, ayah.numberInSurah] : null;
  }
  return null;
}

function recordAyahsRead(refs) {
  const result = markAyahsRead(refs.filter((ref) => ref.length === 2 && ref.every(Number.isFinite)));
  if (result.completedKhatam) showToast('Masya Allah, khatam! Semoga Allah menerima tilawah Anda.');
  else if (result.reachedTarget) showToast('Target tilawah hari ini tercapai. Alhamdulillah!');
}

function bindMushaf(wrap, book, juzIndexByKey) {
  const key = mushafKey();
  const label = wrap.querySelector('.mushaf-page-label');
  const [nextButton, previousButton] = [wrap.querySelector('[data-mushaf-step="1"]'), wrap.querySelector('[data-mushaf-step="-1"]')];
  const updateLabel = () => {
    const shown = visiblePages(book);
    if (!shown.length) return;
    const numbers = shown.map((page) => Number(page.dataset.page)).sort((a, b) => a - b);
    mushafPage = { key, page: numbers[0] };
    const juzNumbers = [...new Set(shown.map((page) => Number(page.dataset.juz)))].sort((a, b) => a - b);
    label.textContent = `Halaman ${numbers.join('–')} · Juz ${juzNumbers.join('–')}`;
    fitBookHeight(book);
    // Progres tilawah: halaman yang dibuka minimal 6 detik dihitung terbaca.
    clearTimeout(mushafReadTimer);
    mushafReadTimer = setTimeout(() => {
      if (!book.isConnected) return;
      const refs = shown.flatMap((page) => [...page.querySelectorAll('.mushaf-end[data-key]')].map((end) => end.dataset.key.split(':').map(Number)));
      recordAyahsRead(refs);
      // Posisi "Lanjutkan baca": ayat pertama (milik surah/juz ini) pada halaman yang sedang dibuka.
      const firstPage = [...shown].sort((a, b) => Number(a.dataset.page) - Number(b.dataset.page))[0];
      const firstKey = firstPage?.querySelector('[data-key]:not(.outside)')?.dataset.key;
      if (!firstKey) return;
      if (currentSurah) saveResumeSurah(currentSurah.nomor, currentSurah.namaLatin, Number(firstKey.split(':')[1]));
      else if (currentJuzData && juzIndexByKey?.has(firstKey)) saveResumeJuz(currentJuzData.number, juzIndexByKey.get(firstKey));
    }, 6000);
    const maxScroll = book.scrollWidth - book.clientWidth;
    previousButton.disabled = Math.abs(book.scrollLeft) < 4;
    nextButton.disabled = Math.abs(book.scrollLeft) > maxScroll - 4;
  };
  let frame = 0;
  book.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(updateLabel);
  }, { passive: true });
  updateLabel();
  wrap.querySelectorAll('[data-mushaf-step]').forEach((button) => button.addEventListener('click', () => {
    stepBook(book, Number(button.dataset.mushafStep));
    const top = book.getBoundingClientRect().top;
    if (top < 0) window.scrollBy({ top: top - 70, behavior: 'smooth' });
  }));
  // Ketuk nomor ayat = tandai bacaan terakhir; ketuk kata = pilih titik mulai audio.
  book.addEventListener('click', (event) => {
    const end = event.target.closest('.mushaf-end:not(.outside)');
    if (end) {
      markMushafLastRead(book, end.dataset.key, juzIndexByKey);
      return;
    }
    const word = event.target.closest('.mushaf-word:not(.outside)');
    if (word) selectMushafAyah(book, word.dataset.key, juzIndexByKey);
  });
  let lastWidth = book.clientWidth;
  const observer = new ResizeObserver(() => {
    if (!book.isConnected) {
      observer.disconnect();
      return;
    }
    if (Math.abs(book.clientWidth - lastWidth) < 2) return;
    lastWidth = book.clientWidth;
    const page = mushafPage?.page;
    fitMushafBook(book, mushafFitOptions());
    scrollBookToPage(book, book.querySelector(`.mushaf-page[data-page="${page}"]`));
  });
  observer.observe(book);
}

// Mengetuk kata hanya memilih ayatnya sebagai titik mulai audio (bacaan terakhir tidak berubah).
function selectMushafAyah(book, key, juzIndexByKey) {
  const nodes = book.querySelectorAll(`[data-key="${key}"]`);
  if (preferences.hideArabic) {
    const reveal = !nodes[0]?.classList.contains('revealed');
    nodes.forEach((node) => node.classList.toggle('revealed', reveal));
  }
  if (!audioPlayer.paused) return;
  const ayah = Number(key.split(':')[1]);
  if (currentSurah) audioCurrentAyah = ayah;
  else if (currentJuzData) audioCurrentJuzIndex = juzIndexByKey.get(key);
  audioStatusMessage = '';
  updateAudioUi();
}

// Mengetuk nomor ayat menandai ayat itu sebagai bacaan terakhir.
function markMushafLastRead(book, key, juzIndexByKey) {
  dismissMushafHint();
  const ayah = Number(key.split(':')[1]);
  if (currentSurah) {
    setLastReadWithUndo(
      () => saveLastSurahRead({ number: currentSurah.nomor, name: currentSurah.namaLatin, ayah }),
      `Ayat ${ayah} ditandai sebagai bacaan terakhir`,
    );
  } else if (currentJuzData) {
    const index = juzIndexByKey.get(key);
    if (index === undefined) return;
    const item = currentJuzData.arabic[index];
    setLastReadWithUndo(
      () => saveLastJuzRead(currentJuzData.number, index),
      `${item.surahName} ayat ${item.numberInSurah} ditandai sebagai bacaan terakhir`,
    );
  }
}

// Petunjuk satu kali di mode mushaf: cara menandai bacaan terakhir tidak terlihat dengan sendirinya.
const MUSHAF_HINT_KEY = 'nurquran-hint-mushaf-mark';

function mushafHintMarkup() {
  if (localStorage.getItem(MUSHAF_HINT_KEY)) return '';
  return `<div class="mushaf-hint" role="note">${icon('bookmark')}<p><strong>Ketuk nomor ayat</strong> untuk menandai bacaan terakhir. Ketuk kata untuk memilih ayat yang diputar audio.</p><button type="button" class="text-button" data-mushaf-hint-close>Mengerti</button></div>`;
}

function dismissMushafHint() {
  localStorage.setItem(MUSHAF_HINT_KEY, '1');
  document.querySelector('.mushaf-hint')?.remove();
}

// Ikuti audio ke halaman berikutnya hanya jika pengguna sedang melihat halaman ayat sebelumnya.
function followMushaf(previous, next) {
  const book = next?.closest('.mushaf-book');
  if (!book) return;
  const shown = visiblePages(book);
  const page = next.closest('.mushaf-page');
  const followingAlong = !previous || shown.includes(previous.closest('.mushaf-page'));
  if (!followingAlong) return;
  if (!shown.includes(page)) scrollBookToPage(book, page, true);
  if (!isInViewport(next, -130)) {
    window.scrollBy({ top: next.getBoundingClientRect().top - window.innerHeight * 0.4, behavior: 'smooth' });
  }
}

function setActiveMushafKey(key) {
  const book = document.querySelector('.mushaf-book');
  if (!book) return false;
  const previous = book.querySelector('.audio-ayah-active');
  if ((previous?.dataset.key ?? null) === (key || null)) return true;
  book.querySelectorAll('.audio-ayah-active').forEach((node) => node.classList.remove('audio-ayah-active'));
  if (!key) return true;
  const nodes = book.querySelectorAll(`[data-key="${key}"]`);
  nodes.forEach((node) => node.classList.add('audio-ayah-active'));
  if (nodes[0]) followMushaf(previous, nodes[0]);
  return true;
}

/* ---------- Halaman surah ---------- */

function currentRange() {
  return activeVerseRange ?? { start: 1, end: currentSurah?.ayat.length ?? 1 };
}

// Surah panjang digambar bertahap: ayat di sekitar posisi awal langsung tampil, sisanya ditambahkan per
// potongan saat browser senggang, sehingga halaman cepat bisa dibaca dan disentuh. Kode yang mencari ayat
// tertentu memakai verseNode(), yang menggambar sisa ayat lebih dulu bila ayat itu belum ada.
const VERSE_FIRST_BATCH = 12; // cukup untuk lebih dari satu layar penuh
const VERSE_CHUNK = 10; // potongan kecil agar tidak ada tugas panjang yang menahan sentuhan
let pendingVerses = null;

function flushPendingVerses(limit = Infinity) {
  const job = pendingVerses;
  if (!job) return;
  if (!job.list.isConnected) { pendingVerses = null; return; }
  const batch = job.items.splice(0, limit);
  if (!job.items.length) pendingVerses = null;
  job.list.insertAdjacentHTML('beforeend', batch.map(job.build).join(''));
  document.dispatchEvent(new CustomEvent('verses-appended'));
}

function queueRemainingVerses(list, items, build) {
  pendingVerses = items.length ? { list, items, build } : null;
  const job = pendingVerses;
  const step = () => {
    if (pendingVerses !== job) return;
    flushPendingVerses(VERSE_CHUNK);
    if (pendingVerses === job) afterFirstPaint(step);
  };
  if (job) afterFirstPaint(step);
}

function verseNode(ayah) {
  const selector = `.verse[data-ayah="${ayah}"]`;
  let node = document.querySelector(selector);
  if (!node && pendingVerses) {
    flushPendingVerses();
    node = document.querySelector(selector);
  }
  return node;
}

function drawReader(initialAyah, { scroll = true } = {}) {
  const englishAyahs = currentEnglishAyahs;
  const { ayat, ...meta } = currentSurah;
  const isMushaf = preferences.readingMode === 'mushaf';
  const range = currentRange();
  const displayedAyat = ayat.filter((verse) => verse.nomorAyat >= range.start && verse.nomorAyat <= range.end);
  const previous = meta.suratSebelumnya && typeof meta.suratSebelumnya === 'object' ? meta.suratSebelumnya : (meta.nomor > 1 ? { nomor: meta.nomor - 1 } : null);
  const next = meta.suratSelanjutnya && typeof meta.suratSelanjutnya === 'object' ? meta.suratSelanjutnya : (meta.nomor < 114 ? { nomor: meta.nomor + 1 } : null);
  const surahName = (item) => item?.namaLatin || surahs.find((surah) => surah.nomor === item?.nomor)?.namaLatin || '';
  const hasBismillah = meta.nomor !== 1 && meta.nomor !== 9;
  const summary = plainTextFromHtml(meta.deskripsi || '');
  const isPartialRange = range.start !== 1 || range.end !== ayat.length;
  const lastReadAyah = lastReadAyahOfCurrentSurah();
  const surahArabic = (item) => item?.nama || surahs.find((surah) => surah.nomor === item?.nomor)?.nama || '';
  const buildVerse = (verse) => verseMarkup(verse, englishAyahs[verse.nomorAyat - 1], verse.nomorAyat === lastReadAyah, preferences.qari === SYNC_RECITER_ID ? synchronizedChapter?.wordsByAyah.get(verse.nomorAyat) : null);
  // Mode mushaf menyusun halaman dari semua ayat sekaligus, jadi tidak dibagi.
  const firstCount = isMushaf ? displayedAyat.length : Math.max(VERSE_FIRST_BATCH, initialAyah - range.start + 6);
  const firstVerses = displayedAyat.slice(0, firstCount);
  pendingVerses = null;
  app.innerHTML = shell(`<main class="reader-page ${isMushaf ? 'mushaf-mode' : ''} ${preferences.hideArabic ? 'hafalan-mode' : ''} ${translationsHidden ? 'hide-translations' : ''}">
    <div class="reader-topline"><a class="back-link" href="/">${icon('chevronLeft')}<span>Beranda</span></a><span class="reading-mark">AL-QUR'AN · ${String(meta.nomor).padStart(3, '0')}</span><a class="text-button juz-switch-link" href="/">Daftar surah</a></div>
    ${surahCoverMarkup(meta, summary)}
    ${hasBismillah && range.start === 1 && !isMushaf ? basmalahMarkup() : ''}
    ${readingToolsMarkup(isMushaf)}
    ${isPartialRange ? `<div class="range-banner"><span>${isMushaf ? 'Rentang audio' : 'Menampilkan'} ayat ${range.start}–${range.end}</span><button type="button" class="text-button" id="range-reset-inline">Tampilkan semua ayat</button></div>` : ''}
    <div class="verse-list${isMushaf ? ' mushaf-book-wrap loading' : ''}" id="verse-list">${isMushaf && hasBismillah && range.start === 1 ? basmalahMarkup() : ''}${firstVerses.map(buildVerse).join('')}</div>
    <nav class="surah-pagination" aria-label="Surah lain">${pagerCardMarkup('prev', previous ? `/?nomor=${previous.nomor}` : null, 'Surah sebelumnya', surahName(previous) || 'Awal mushaf', previous ? surahCalligraphy(previous.nomor, surahArabic(previous)) : '')}${pagerCardMarkup('next', next ? `/?nomor=${next.nomor}` : null, 'Surah berikutnya', surahName(next) || 'Akhir mushaf', next ? surahCalligraphy(next.nomor, surahArabic(next)) : '')}</nav>
    ${playerMarkup('', `Ayat ${audioCurrentAyah} dari ${meta.jumlahAyat}`)}
    ${toolsSheetMarkup({ range, total: ayat.length })}
  </main>`, { player: true });
  bindShell();
  if (!isMushaf) queueRemainingVerses(document.querySelector('#verse-list'), displayedAyat.slice(firstCount), buildVerse);
  bindCommonReaderUi({
    onModeChange: () => drawReader(lastReadAyahOfCurrentSurah() || 1),
  });
  bindReader();
  loadSurahCoverDetails(meta.nomor);
  fitMedallionName();
  updateAudioUi();
  if (isMushaf) mountMushaf(`${meta.nomor}:${initialAyah}`);
  else {
    if (scroll && initialAyah > 1) document.querySelector(`[data-ayah="${initialAyah}"]`)?.scrollIntoView({ block: 'center' });
    scheduleResumeSave();
  }
}

function bindReader() {
  // Satu pendengar untuk seluruh daftar, sehingga ayat yang ditambahkan belakangan ikut berfungsi.
  document.querySelector('#verse-list')?.addEventListener('click', (event) => {
    const bookmark = event.target.closest('[data-bookmark]');
    if (bookmark) {
      const ayah = Number(bookmark.dataset.bookmark);
      setLastReadWithUndo(
        () => saveLastSurahRead({ number: currentSurah.nomor, name: currentSurah.namaLatin, ayah }),
        `Ayat ${ayah} ditandai sebagai bacaan terakhir`,
      );
      return;
    }
    const play = event.target.closest('[data-play-ayah]');
    if (play) {
      playAyah(Number(play.dataset.playAyah));
      return;
    }
    const share = event.target.closest('[data-share-ayah]');
    if (share) {
      const verse = currentSurah.ayat[Number(share.dataset.shareAyah) - 1];
      handleShare(share, {
        arabic: quranText(currentSurah.nomor, verse.nomorAyat, verse.teksArab), translation: verse.teksIndonesia, surahName: currentSurah.namaLatin, surahNumber: currentSurah.nomor, ayahNumber: verse.nomorAyat,
      });
      return;
    }
    const tafsirButton = event.target.closest('[data-tafsir]');
    if (tafsirButton) {
      const panel = tafsirButton.nextElementSibling;
      panel.hidden = !panel.hidden;
      tafsirButton.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) fillTafsirPanel(panel, Number(tafsirButton.dataset.tafsir));
      return;
    }
    const node = event.target.closest('.verse[data-ayah]');
    // Klik pada tombol (putar, tandai, bagikan, tafsir) atau isi tafsir tidak dihitung sebagai memilih ayat.
    if (!node || event.target.closest('button, a, input, select, .tafsir')) return;
    if (preferences.hideArabic) node.classList.toggle('revealed');
    const selectedAyah = Number(node.dataset.ayah);
    // Mengetuk ayat (atau kata/tanda tajwid di dalamnya) hanya memilih titik mulai audio.
    // Bacaan terakhir hanya berubah lewat tombol penanda agar tidak tergeser tanpa sengaja.
    if (audioPlayer.paused) {
      audioCurrentAyah = selectedAyah;
      audioStatusMessage = '';
      updateAudioUi();
    }
  });
  document.querySelector('#qari-select').addEventListener('change', (event) => {
    const resumePlayback = !audioPlayer.paused;
    audioOperation += 1;
    audioPlayer.pause();
    setActiveAudioAyah(null);
    preferences.qari = event.currentTarget.value;
    savePreferences();
    audioStatusMessage = '';
    if (preferences.qari === SYNC_RECITER_ID) {
      audioStatusMessage = 'Memuat data sinkronisasi...';
      updateAudioUi();
      loadSynchronizedChapter(currentSurah.nomor).then(() => {
        audioStatusMessage = '';
        refreshView();
        if (resumePlayback) playAyah(audioCurrentAyah);
      }).catch((error) => {
        synchronizedChapter = null;
        audioStatusMessage = `${error.message} Audio qari ini tidak dapat disinkronkan.`;
        refreshView();
      });
    } else {
      synchronizedChapter = null;
      refreshView();
      if (resumePlayback) playAyah(audioCurrentAyah);
    }
  });
  document.querySelector('#audio-play').addEventListener('click', () => {
    if (audioPlayer.paused && audioPlayer.src && audioPlayer.dataset.ayah === String(audioCurrentAyah) && audioPlayer.dataset.qari === preferences.qari) {
      applyPlaybackRate();
      audioPlayer.play().catch(() => { audioStatusMessage = 'Audio gagal diputar.'; updateAudioUi(); });
    } else if (audioPlayer.paused) playAyah(audioCurrentAyah);
    else audioPlayer.pause();
  });
  document.querySelector('#audio-previous').addEventListener('click', () => moveAudio(-1));
  document.querySelector('#audio-next').addEventListener('click', () => moveAudio(1));
  document.querySelector('#audio-seek').addEventListener('input', (event) => {
    if (audioPlayer.dataset.audioMode === 'timed' && synchronizedChapter) {
      const range = currentRange();
      const start = synchronizedChapter.timingsByAyah.get(range.start)?.timestamp_from ?? 0;
      const end = synchronizedChapter.timingsByAyah.get(range.end)?.timestamp_to ?? synchronizedChapter.duration;
      audioPlayer.currentTime = (start + ((Number(event.currentTarget.value) / 100) * (end - start))) / 1000;
    } else if (Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0) {
      audioPlayer.currentTime = (Number(event.currentTarget.value) / 100) * audioPlayer.duration;
    }
  });
  const applyRange = (start, end) => {
    audioPlayer.pause();
    activeVerseRange = { start, end };
    audioCurrentAyah = start;
    audioStatusMessage = '';
    rangePlayCount = 0;
    closeDialog(document.querySelector('#tools-sheet'));
    drawReader(lastReadAyahOfCurrentSurah() || 1, { scroll: false });
    document.querySelector('#verse-list')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  document.querySelector('#verse-range-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const start = Number(document.querySelector('#range-start').value);
    const end = Number(document.querySelector('#range-end').value);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > currentSurah.ayat.length || start > end) {
      document.querySelector('#range-error').textContent = `Masukkan rentang 1–${currentSurah.ayat.length} dengan angka awal tidak melebihi angka akhir.`;
      return;
    }
    applyRange(start, end);
  });
  const resetRange = () => applyRange(1, currentSurah.ayat.length);
  document.querySelector('#range-reset').addEventListener('click', resetRange);
  document.querySelector('#range-reset-inline')?.addEventListener('click', resetRange);
  document.querySelector('.summary-expand')?.addEventListener('click', (event) => {
    const button = event.currentTarget;
    const copy = document.querySelector('.summary-copy');
    const expanded = button.getAttribute('aria-expanded') === 'true';
    copy.classList.toggle('expanded', !expanded);
    button.setAttribute('aria-expanded', String(!expanded));
    button.querySelector('span').textContent = expanded ? 'Baca selengkapnya' : 'Ringkas kembali';
  });
}

function markLastRead(node) {
  document.querySelectorAll('.verse.last-read').forEach((item) => item.classList.remove('last-read'));
  document.querySelectorAll('[data-bookmark], [data-juz-bookmark]').forEach((button) => { button.innerHTML = icon('bookmark'); });
  if (!node) return;
  node.classList.add('last-read');
  const bookmark = node.querySelector('[data-bookmark], [data-juz-bookmark]');
  if (bookmark) bookmark.innerHTML = icon('bookmarkFilled');
}

/* ---------- Halaman juz ---------- */

function drawJuz(scrollToIndex = null) {
  const { number, arabic, indonesian, english } = currentJuzData;
  const isMushaf = preferences.readingMode === 'mushaf';
  const lastReadIndex = lastReadIndexOfCurrentJuz();
  const verses = arabic.map((ayah, index) => {
    const chapterChanged = index === 0 || ayah.surah.number !== arabic[index - 1].surah.number;
    const chapterHeading = chapterChanged
      ? `<div class="juz-chapter-heading ${isMushaf ? 'mushaf-chapter-heading' : ''}"><span>${escapeHtml(ayah.surahName)}</span>${surahCalligraphy(ayah.surah.number, ayah.surah.name, true)}</div>`
      : '';
    const chapterBismillah = chapterChanged && ayah.numberInSurah === 1 && ayah.surah.number !== 1 && ayah.surah.number !== 9
      ? basmalahMarkup()
      : '';
    if (isMushaf) {
      return `${chapterHeading}${chapterBismillah}${mushafVerseMarkup(ayah.numberInSurah, arabicMarkup(quranText(ayah.surah.number, ayah.numberInSurah, ayah.text), `${ayah.surah.number}:${ayah.numberInSurah}`), `juz-ayah-${ayah.number}`, index)}`;
    }
    const label = `${ayah.surahName} ayat ${ayah.numberInSurah}`;
    const isLastRead = index === lastReadIndex;
    return `${chapterHeading}${chapterBismillah}<article class="juz-verse verse ${isLastRead ? 'last-read' : ''}" data-juz-ayah="${index}" id="juz-ayah-${ayah.number}">
      <div class="verse-heading">${verseBadgeMarkup(ayah.numberInSurah, ayah.surahName)}${verseActionsMarkup({
        playAttr: `data-play-juz-ayah="${index}"`, bookmarkAttr: `data-juz-bookmark="${index}"`, shareAttr: `data-share-juz-ayah="${index}"`, label: escapeHtml(label), isLastRead, saveRef: [ayah.surah.number, ayah.numberInSurah],
      })}</div>
      <p class="arabic-text" lang="ar" dir="rtl">${withAyahEnd(arabicMarkup(quranText(ayah.surah.number, ayah.numberInSurah, ayah.text), `${ayah.surah.number}:${ayah.numberInSurah}`), ayah.numberInSurah)}</p>
      ${preferences.latin ? `<p class="latin-text">${escapeHtml(ayah.latin || '')}</p>` : ''}
      ${translationsMarkup(indonesian[index].text, english[index].text, 'juz-translations')}
    </article>`;
  }).join('');
  const currentJuzAyah = arabic[audioCurrentJuzIndex];
  app.innerHTML = shell(`<main class="reader-page juz-page ${isMushaf ? 'mushaf-mode' : ''} ${preferences.hideArabic ? 'hafalan-mode' : ''} ${translationsHidden ? 'hide-translations' : ''}">
    <div class="reader-topline"><a class="back-link" href="/">${icon('chevronLeft')}<span>Beranda</span></a><span class="reading-mark">AL-QUR'AN · JUZ ${String(number).padStart(2, '0')}</span><a class="text-button juz-switch-link" href="/?kategori=juz">Daftar juz</a></div>
    ${juzCoverMarkup(number, arabic)}
    ${readingToolsMarkup(isMushaf)}
    <div class="verse-list juz-verse-list${isMushaf ? ' mushaf-book-wrap loading' : ''}">${verses}</div>
    <nav class="surah-pagination" aria-label="Juz lain">${pagerCardMarkup('prev', number > 1 ? `/?juz=${number - 1}` : null, 'Juz sebelumnya', number > 1 ? `Juz ${number - 1}` : 'Awal mushaf', escapeHtml(JUZ_INFO[number - 2]?.[2] ?? ''))}${pagerCardMarkup('next', number < 30 ? `/?juz=${number + 1}` : null, 'Juz berikutnya', number < 30 ? `Juz ${number + 1}` : 'Akhir mushaf', escapeHtml(JUZ_INFO[number]?.[2] ?? ''))}</nav>
    ${playerMarkup('juz-', `${currentJuzAyah.surahName} ${currentJuzAyah.numberInSurah}`)}
    ${toolsSheetMarkup({ juz: true })}
  </main>`, { player: true });
  bindShell();
  bindCommonReaderUi({ onModeChange: () => drawJuz(lastReadIndexOfCurrentJuz() ?? audioCurrentJuzIndex) });
  bindJuz(number);
  updateAudioUi();
  if (isMushaf) mountMushaf(juzAyahKey(scrollToIndex ?? lastReadIndex ?? audioCurrentJuzIndex));
  else {
    if (scrollToIndex > 0) {
      const target = document.querySelector(`.juz-verse[data-juz-ayah="${scrollToIndex}"]`);
      target?.scrollIntoView({ block: 'center' });
    }
    scheduleResumeSave();
  }
}

function bindJuz(number) {
  document.querySelectorAll('[data-play-juz-ayah]').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    playJuzAyah(Number(button.dataset.playJuzAyah));
  }));
  document.querySelectorAll('[data-juz-bookmark]').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    const index = Number(button.dataset.juzBookmark);
    const ayah = currentJuzData.arabic[index];
    setLastReadWithUndo(
      () => saveLastJuzRead(number, index),
      `${ayah.surahName} ayat ${ayah.numberInSurah} ditandai sebagai bacaan terakhir`,
    );
  }));
  document.querySelectorAll('[data-share-juz-ayah]').forEach((button) => button.addEventListener('click', (event) => {
    event.stopPropagation();
    const index = Number(button.dataset.shareJuzAyah);
    const ayah = currentJuzData.arabic[index];
    handleShare(button, {
      arabic: quranText(ayah.surah.number, ayah.numberInSurah, ayah.text), translation: currentJuzData.indonesian[index].text, surahName: ayah.surahName, surahNumber: ayah.surah.number, ayahNumber: ayah.numberInSurah,
    });
  }));
  document.querySelector('#juz-qari-select').addEventListener('change', (event) => {
    const resumePlayback = !audioPlayer.paused;
    audioOperation += 1;
    audioPlayer.pause();
    preferences.qari = event.currentTarget.value;
    savePreferences();
    audioStatusMessage = '';
    refreshView();
    if (resumePlayback) playJuzAyah(audioCurrentJuzIndex);
  });
  document.querySelector('#juz-audio-play').addEventListener('click', () => {
    if (audioPlayer.paused && audioPlayer.dataset.audioMode === 'juz-ayah'
      && audioPlayer.dataset.juzIndex === String(audioCurrentJuzIndex)
      && audioPlayer.dataset.qari === getJuzAudioQari()) {
      applyPlaybackRate();
      audioPlayer.play().catch(() => {
        audioStatusMessage = 'Audio gagal diputar. Periksa koneksi atau pilih qari lain.';
        updateAudioUi();
      });
    } else if (audioPlayer.paused) playJuzAyah(audioCurrentJuzIndex);
    else audioPlayer.pause();
  });
  document.querySelector('#juz-audio-previous').addEventListener('click', () => moveJuzAudio(-1));
  document.querySelector('#juz-audio-next').addEventListener('click', () => moveJuzAudio(1));
  document.querySelector('#juz-audio-seek').addEventListener('input', (event) => {
    if (Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0) {
      audioPlayer.currentTime = (Number(event.currentTarget.value) / 100) * audioPlayer.duration;
    }
  });
  document.querySelectorAll('.juz-verse[data-juz-ayah]').forEach((node) => node.addEventListener('click', (event) => {
    if (event.target.closest('button, a, input, select')) return;
    if (preferences.hideArabic) node.classList.toggle('revealed');
    const index = Number(node.dataset.juzAyah);
    // Mengetuk ayat hanya memilih titik mulai audio; bacaan terakhir diubah lewat tombol penanda.
    if (audioPlayer.paused) {
      audioCurrentJuzIndex = index;
      audioStatusMessage = '';
      updateAudioUi();
    }
  }));
}

/* ---------- Kontrol bersama: mode baca, tajwid, hafalan, lembar alat ---------- */

/* ---------- Audio offline (unduh per surah / juz) ---------- */

const OFFLINE_AUDIO_HINT = 'Sedang offline. Unduh audio lewat Alat → Audio offline saat ada internet.';
let audioDownload = null; // { key, controller, done, total, bytes }

const formatMb = (bytes) => `${(bytes / 1048576).toLocaleString('id-ID', { maximumFractionDigits: bytes < 10485760 ? 1 : 0 })} MB`;

function activeQari() {
  return currentJuzData && !currentSurah ? getJuzAudioQari() : preferences.qari;
}

function currentAudioRefs() {
  if (currentSurah) return currentSurah.ayat.map((verse) => [currentSurah.nomor, verse.nomorAyat]);
  if (currentJuzData) return currentJuzData.arabic.map((ayah) => [ayah.surah.number, ayah.numberInSurah]);
  return [];
}

function offlineScopeLabel() {
  return currentSurah ? `surah ${currentSurah.namaLatin}` : `juz ${currentJuzData?.number ?? ''}`;
}

function drawOfflineAudio() {
  const section = document.querySelector('#offline-audio');
  if (!section) return;
  const qari = activeQari();
  const qariName = RECITERS.find((item) => item.id === qari)?.name ?? '';
  const refs = currentAudioRefs();
  const head = `<h3>Audio offline</h3>`;
  if (!offlineSupported(qari)) {
    section.innerHTML = `${head}<p class="offline-note">${qari === SYNC_RECITER_ID ? 'Qari “sinkron kata” belum bisa diunduh.' : `${escapeHtml(qariName)} belum bisa diunduh.`} Pilih Misyari Rasyid Al-Afasi, As-Sudais, Al-Juhany, Al-Qasim, Yasser Al-Dosari, atau Al-Minshawi bersama anak-anak untuk mendengarkan tanpa internet.</p>`;
    return;
  }
  const scopeKey = `${qari}|${offlineScopeLabel()}`;
  const have = downloadedCount(qari, refs);
  const total = refs.length;
  const running = audioDownload?.key === scopeKey ? audioDownload : null;
  let body;
  if (running) {
    const percent = Math.round((running.done / running.total) * 100);
    body = `<div class="offline-progress"><div class="offline-bar"><i style="width:${percent}%"></i></div>
      <p class="offline-status"><span>Mengunduh ${running.done}/${running.total} ayat · ${formatMb(running.bytes)}</span><button type="button" class="text-button danger" data-offline-cancel>Batalkan</button></p></div>`;
  } else if (have >= total) {
    body = `<p class="offline-done">${icon('check')}<span><strong>Tersimpan di perangkat</strong><small>${total} ayat · ${escapeHtml(qariName)} · bisa diputar tanpa internet</small></span></p>
      <button type="button" class="text-button danger" data-offline-delete>${icon('trash')}Hapus unduhan ${escapeHtml(offlineScopeLabel())}</button>`;
  } else {
    body = `<p class="offline-note">Simpan audio ${escapeHtml(offlineScopeLabel())} (${total} ayat, ${escapeHtml(qariName)}) agar bisa diputar tanpa internet.${have ? ` Sudah tersimpan ${have} ayat.` : ''}</p>
      <button type="button" class="primary-button offline-button" data-offline-download ${navigator.onLine ? '' : 'disabled'}>${icon('download')}${have ? 'Lanjutkan unduhan' : `Unduh audio ${escapeHtml(offlineScopeLabel())}`}</button>
      ${navigator.onLine ? '' : '<small class="sheet-note">Sambungkan ke internet untuk mengunduh.</small>'}`;
  }
  section.innerHTML = `${head}${body}`;
}

async function startOfflineDownload() {
  const qari = activeQari();
  const refs = currentAudioRefs();
  const key = `${qari}|${offlineScopeLabel()}`;
  audioDownload?.controller.abort(); // hanya satu unduhan berjalan
  const controller = new AbortController();
  audioDownload = { key, controller, done: 0, total: refs.length, bytes: 0 };
  drawOfflineAudio();
  try {
    await downloadAudio(qari, refs, {
      signal: controller.signal,
      onProgress: (done, total, bytes) => {
        if (audioDownload?.key !== key) return;
        Object.assign(audioDownload, { done, total, bytes });
        drawOfflineAudio();
      },
    });
    if (audioDownload?.controller === controller) audioDownload = null;
    await prepareLocalAudio(qari, refs);
    showToast('Audio tersimpan. Bisa diputar tanpa internet.');
  } catch (error) {
    const cancelled = error?.name === 'AbortError';
    if (audioDownload?.controller === controller) audioDownload = null;
    if (!cancelled) showToast(`Unduhan terhenti: ${navigator.onLine ? error.message : 'koneksi terputus'}. Ketuk lanjutkan untuk meneruskan.`);
  }
  drawOfflineAudio();
}

function bindOfflineAudio() {
  const section = document.querySelector('#offline-audio');
  if (!section) return;
  drawOfflineAudio();
  // Catatan unduhan dicocokkan dengan file yang benar-benar ada, baru audio lokal disiapkan.
  const qari = activeQari();
  syncDownloadedWithCache(qari)
    .then((changed) => { if (changed && !audioDownload) drawOfflineAudio(); })
    .catch(() => {})
    .then(() => prepareLocalAudio(qari, currentAudioRefs()))
    .catch(() => {});
  section.addEventListener('click', async (event) => {
    if (event.target.closest('[data-offline-download]')) startOfflineDownload();
    else if (event.target.closest('[data-offline-cancel]')) audioDownload?.controller.abort();
    else if (event.target.closest('[data-offline-delete]')) {
      if (!confirm(`Hapus audio ${offlineScopeLabel()} dari perangkat?`)) return;
      await deleteAudio(activeQari(), currentAudioRefs());
      drawOfflineAudio();
      showToast('Unduhan audio dihapus');
    }
  });
}

function bindCommonReaderUi({ onModeChange }) {
  const sheet = document.querySelector('#tools-sheet');
  bindOfflineAudio();
  document.querySelectorAll('[data-reading-mode]').forEach((button) => button.addEventListener('click', () => {
    if (preferences.readingMode === button.dataset.readingMode) return;
    preferences.readingMode = button.dataset.readingMode;
    savePreferences();
    mushafPage = null;
    onModeChange();
  }));
  document.querySelector('#tajwid-toggle').addEventListener('click', () => {
    preferences.tajwid = !preferences.tajwid;
    savePreferences();
    ensureTajweedData().catch(() => {}).then(() => refreshView());
  });
  document.querySelector('#hafalan-toggle').addEventListener('click', () => setHafalan(!preferences.hideArabic));
  bindReadingPosition();
  document.querySelector('#hafalan-check').addEventListener('change', (event) => setHafalan(event.currentTarget.checked));
  document.querySelectorAll('[data-open-tools]').forEach((button) => button.addEventListener('click', () => openDialog(sheet)));
  sheet.querySelector('[data-close-sheet]').addEventListener('click', () => closeDialog(sheet));
  sheet.querySelector('[data-open-settings]').addEventListener('click', () => { closeDialog(sheet); openSettings(); });
  sheet.querySelectorAll('[data-choice]').forEach((button) => button.addEventListener('click', () => {
    const key = button.dataset.choice;
    preferences[key] = Number(button.dataset.value);
    savePreferences();
    sheet.querySelectorAll(`[data-choice="${key}"]`).forEach((item) => {
      const selected = item === button;
      item.classList.toggle('selected', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    if (key === 'playbackRate') applyPlaybackRate();
    if (key === 'repeatAyah') ayahPlayCount = 0;
    if (key === 'repeatRange') rangePlayCount = 0;
    updateAudioUi();
  }));
  sheet.querySelectorAll('[data-script]').forEach((button) => button.addEventListener('click', () => setScript(button.dataset.script)));
  sheet.querySelectorAll('[data-size]').forEach((button) => button.addEventListener('click', () => setMushafSize(button.dataset.size)));
}

function setHafalan(enabled) {
  preferences.hideArabic = enabled;
  savePreferences();
  document.querySelector('.reader-page')?.classList.toggle('hafalan-mode', enabled);
  document.querySelectorAll('.verse.revealed, .mushaf-page .revealed').forEach((node) => node.classList.remove('revealed'));
  const toggle = document.querySelector('#hafalan-toggle');
  if (toggle) {
    toggle.classList.toggle('toggle-on', enabled);
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.innerHTML = `${icon(enabled ? 'eyeOff' : 'eye')}<span>Hafalan</span>`;
  }
  const check = document.querySelector('#hafalan-check');
  if (check) check.checked = enabled;
  showToast(enabled ? 'Mode hafalan aktif — ketuk ayat untuk mengintip' : 'Teks Arab ditampilkan kembali');
}

async function handleShare(button, data) {
  if (button.disabled) return;
  button.disabled = true;
  showToast('Menyiapkan gambar ayat...');
  try {
    const result = await shareAyahImage(data);
    if (result === 'downloaded') showToast('Gambar ayat tersimpan di folder unduhan');
    else if (result === 'shared') showToast('Gambar ayat siap dibagikan');
  } catch {
    showToast('Gambar ayat gagal dibuat. Coba lagi.');
  } finally {
    button.disabled = false;
  }
}

/* ---------- Teks Arab, sinkron kata, tafsir ---------- */

function renderSynchronizedWords(words, kemenagText = '', key = '') {
  // Tulisan Kemenag: kata ke-n teks Kemenag menggantikan kata ke-n teks Madinah, sehingga penanda kata tetap sinkron.
  const count = Math.max(0, ...words.map((word) => word.position));
  const kemenag = preferences.script === 'kemenag' && kemenagText ? kemenagWords(kemenagText, count) : null;
  // Warna tajwid akurat per kata (bila datanya ada): setiap kata dibungkus langsung.
  const source = preferences.tajwid && key ? tajweedSource.get(key) : null;
  if (source) {
    const parts = words.map((word) => {
      const wordText = kemenag ? (kemenag[word.position - 1] ?? '') : (word.text_qpc_hafs || word.text_uthmani);
      if (!wordText) return null;
      const html = colorWord(wordText, source[word.position - 1]) ?? highlightBasicTajwid(wordText);
      return `<span class="sync-quran-word" data-word-position="${word.position}">${html}</span>`;
    }).filter(Boolean);
    return keepArabicJoining(parts.join(' '));
  }
  let text = '';
  const wordRanges = words.map((word) => {
    const wordText = kemenag ? (kemenag[word.position - 1] ?? '') : (word.text_qpc_hafs || word.text_uthmani);
    if (!wordText) return null;
    if (text) text += ' ';
    const start = text.length;
    text += wordText;
    return { position: word.position, start, end: text.length };
  }).filter(Boolean);
  const container = document.createElement('span');
  container.innerHTML = preferences.tajwid ? highlightBasicTajwid(text) : escapeHtml(text);
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  let totalTextLength = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    textNodes.push({ node, start: totalTextLength, end: totalTextLength + node.textContent.length });
    totalTextLength += node.textContent.length;
  }
  if (totalTextLength !== text.length) return escapeHtml(text);

  for (const word of wordRanges.reverse()) {
    const startNode = textNodes.find((entry) => word.start >= entry.start && word.start < entry.end);
    const endNode = textNodes.find((entry) => word.end > entry.start && word.end <= entry.end);
    if (!startNode || !endNode) continue;
    const range = document.createRange();
    range.setStart(startNode.node, word.start - startNode.start);
    range.setEnd(endNode.node, word.end - endNode.start);
    const wordElement = document.createElement('span');
    wordElement.className = 'sync-quran-word';
    wordElement.dataset.wordPosition = String(word.position);
    wordElement.append(range.extractContents());
    range.insertNode(wordElement);
  }
  return preferences.tajwid ? keepArabicJoining(container.innerHTML) : container.innerHTML;
}

// Pewarna otomatis lama (menebak dari pola huruf): hanya cadangan bila data tajwid akurat tidak tersedia.
function highlightBasicTajwid(text) {
  return upgradeLegacyHtml(Tajweed.parse(escapeHtml(text)));
}

// Satu ayat: data akurat Quran.com bila ada, selain itu pewarna otomatis.
function tajwidHtml(text, key = '') {
  const source = key ? tajweedSource.get(key) : null;
  const accurate = source ? colorVerseText(kemenagWords(text, source.length), source) : null;
  return keepArabicJoining(accurate ?? highlightBasicTajwid(text));
}

// Satu kata mushaf: kata ke-n data akurat untuk ayat yang sama.
function tajwidWordHtml(text, word) {
  const source = word?.key ? tajweedSource.get(word.key) : null;
  const accurate = source && word.position ? colorWord(text, source[word.position - 1]) : null;
  return keepArabicJoining(accurate ?? highlightBasicTajwid(text));
}

// Huruf yang hanya tersambung ke huruf sebelumnya (tidak ke huruf sesudahnya), dan hamzah yang berdiri sendiri.
const RIGHT_JOINING_ONLY = new Set('اأإآٱٲٳدذرزوؤة');
function isArabicLetter(char) {
  const code = char.codePointAt(0);
  return (code >= 0x620 && code <= 0x64A) || code === 0x640 || (code >= 0x671 && code <= 0x6D3) || code === 0x6D5;
}
function isArabicMark(char) {
  const code = char.codePointAt(0);
  return (code >= 0x610 && code <= 0x61A) || (code >= 0x64B && code <= 0x65F) || code === 0x670
    || (code >= 0x6D6 && code <= 0x6ED) || (code >= 0x8D3 && code <= 0x8FF) || code === 0x200D;
}

// Warna tajwid memecah kata menjadi beberapa elemen. Sebagian peramban (terutama di HP) lalu tidak
// menyambung huruf di batas elemen, sehingga huruf tampil terpisah. Karakter ZWJ (U+200D) di kedua
// sisi batas memaksa bentuk sambung, hanya bila kedua huruf memang semestinya tersambung.
function keepArabicJoining(html) {
  if (!html.includes('<')) return html;
  const box = document.createElement('span');
  box.innerHTML = html;
  const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  const lastLetter = (text) => {
    for (let index = text.length - 1; index >= 0; index -= 1) if (!isArabicMark(text[index])) return text[index];
    return null;
  };
  for (let index = 0; index < nodes.length - 1; index += 1) {
    const left = nodes[index];
    const right = nodes[index + 1];
    const before = lastLetter(left.textContent);
    const after = right.textContent[0];
    if (!before || !after || !isArabicLetter(before) || !isArabicLetter(after)) continue;
    if (RIGHT_JOINING_ONLY.has(before) || before === 'ء' || after === 'ء') continue;
    left.textContent += '\u200D';
    right.textContent = `\u200D${right.textContent}`;
  }
  return box.innerHTML;
}

const TAFSIR_KINDS = {
  tahlili: { label: 'Tahlili (lengkap)', source: 'Tafsir Tahlili Kementerian Agama RI, melalui EQuran.id' },
  wajiz: { label: 'Wajiz (ringkas)', source: 'Tafsir Wajiz Kementerian Agama RI, melalui api.quran.gading.dev' },
};

function fillTafsirPanel(panel, ayah) {
  const isWajiz = tafsirKind === 'wajiz';
  const texts = isWajiz ? wajizByAyah : tafsirByAyah;
  const status = isWajiz ? wajizStatus : tafsirStatus;
  const buttons = Object.entries(TAFSIR_KINDS).map(([kind, info]) => (
    `<button type="button" class="tafsir-kind" data-tafsir-kind="${kind}" aria-pressed="${kind === tafsirKind}">${info.label}</button>`
  )).join('');
  panel.innerHTML = `<div class="tafsir-kinds" role="group" aria-label="Pilihan tafsir">${buttons}</div><div class="tafsir-text"></div><p class="tafsir-source">Sumber: ${TAFSIR_KINDS[tafsirKind].source}</p>`;
  const text = panel.querySelector('.tafsir-text');
  if (texts.has(ayah)) text.textContent = texts.get(ayah);
  else if (status === 'ready') text.innerHTML = '<em>Tafsir untuk ayat ini tidak tersedia.</em>';
  else if (status === 'error') text.innerHTML = '<em>Tafsir belum dapat dimuat. Periksa koneksi internet, lalu buka surah ini lagi.</em>';
  else text.innerHTML = '<em>Tafsir sedang dimuat...</em>';
  panel.querySelectorAll('[data-tafsir-kind]').forEach((button) => button.addEventListener('click', () => {
    if (button.dataset.tafsirKind === tafsirKind) return;
    tafsirKind = button.dataset.tafsirKind;
    localStorage.setItem('nurquran-tafsir-kind', tafsirKind);
    if (tafsirKind === 'wajiz' && wajizStatus !== 'ready' && wajizStatus !== 'loading' && currentSurah) loadTafsirWajiz(currentSurah.nomor);
    refreshOpenTafsirPanels();
  }));
}

// Perbarui panel tafsir yang sudah terbuka (data baru selesai dimuat atau jenis tafsir diganti).
function refreshOpenTafsirPanels() {
  document.querySelectorAll('.tafsir-copy:not([hidden])').forEach((panel) => {
    fillTafsirPanel(panel, Number(panel.previousElementSibling?.dataset.tafsir));
  });
}

async function loadTafsir(number) {
  try {
    const result = await getJson(`${API_ID}/tafsir/${number}`);
    if (currentSurah?.nomor !== Number(number)) return;
    tafsirByAyah = new Map(result.data.tafsir.map((item) => [item.ayat, item.teks]));
    tafsirStatus = 'ready';
  } catch {
    if (currentSurah?.nomor !== Number(number)) return;
    tafsirStatus = 'error';
  }
  refreshOpenTafsirPanels();
}

async function loadTafsirWajiz(number) {
  wajizStatus = 'loading';
  try {
    const result = await getJson(`${API_TAFSIR_WAJIZ}/surah/${number}`);
    if (currentSurah?.nomor !== Number(number)) return;
    const entries = result.data.verses
      .map((verse) => [verse.number?.inSurah, verse.tafsir?.id?.short])
      .filter(([ayah, text]) => ayah && text);
    if (!entries.length) throw new Error('Tafsir Wajiz kosong.');
    wajizByAyah = new Map(entries);
    wajizStatus = 'ready';
  } catch {
    if (currentSurah?.nomor !== Number(number)) return;
    wajizStatus = 'error';
  }
  refreshOpenTafsirPanels();
}

/* ---------- Audio ---------- */

function playAyah(number, { auto = false } = {}) {
  if (!currentSurah || number < 1 || number > currentSurah.ayat.length) return;
  if (!auto) rangePlayCount = 0;
  ayahPlayCount = 0;
  if (preferences.qari === SYNC_RECITER_ID) {
    playSynchronizedAyah(number);
    return;
  }
  const operation = ++audioOperation;
  const audioByQari = currentSurah.ayat[number - 1].audio ?? {};
  const selectedQari = audioByQari[preferences.qari] ? preferences.qari : Object.keys(audioByQari)[0];
  const audioUrl = localAudioUrl(selectedQari, currentSurah.nomor, number) ?? audioByQari[selectedQari];
  if (!audioUrl) {
    audioStatusMessage = `Audio ayat ${number} tidak tersedia.`;
    updateAudioUi();
    return;
  }
  audioCurrentAyah = number;
  audioStatusMessage = `Memuat ayat ${number}...`;
  audioPlayer.pause();
  audioPlayer.dataset.ayah = String(number);
  audioPlayer.dataset.qari = selectedQari;
  audioPlayer.dataset.audioMode = 'ayah';
  setActiveTimedWord(null, null);
  setActiveAudioAyah(number);
  audioPlayer.src = audioUrl;
  audioPlayer.load();
  applyPlaybackRate();
  updateAudioUi();
  audioPlayer.play().then(() => {
    if (operation !== audioOperation) return;
    audioStatusMessage = '';
    updateAudioUi();
    const range = currentRange();
    const nextNumber = number < range.end ? number + 1 : range.start;
    if (repeatAyahTarget() === 1 && (number < range.end || repeatRangeTarget() > 1)) {
      prefetchAudio(currentSurah.ayat[nextNumber - 1]?.audio?.[selectedQari]);
    }
  }).catch(() => {
    if (operation !== audioOperation) return;
    setActiveAudioAyah(null);
    audioStatusMessage = navigator.onLine ? 'Audio gagal diputar. Periksa koneksi atau pilih qari lain.' : OFFLINE_AUDIO_HINT;
    updateAudioUi();
  });
}

function getJuzAudioQari() {
  return preferences.qari === SYNC_RECITER_ID ? '05' : preferences.qari;
}

function playJuzAyah(index) {
  if (!currentJuzData || !Number.isInteger(index) || index < 0 || index >= currentJuzData.arabic.length) return;
  ayahPlayCount = 0;
  const ayah = currentJuzData.arabic[index];
  const selectedQari = getJuzAudioQari();
  const audioUrl = localAudioUrl(selectedQari, ayah.surah.number, ayah.numberInSurah) ?? ayah.audio?.[selectedQari];
  if (!audioUrl) {
    audioStatusMessage = `Audio ${ayah.surahName} ayat ${ayah.numberInSurah} tidak tersedia untuk qari ini.`;
    updateAudioUi();
    return;
  }
  const operation = ++audioOperation;
  audioCurrentJuzIndex = index;
  audioCurrentAyah = ayah.numberInSurah;
  audioStatusMessage = `Memuat ${ayah.surahName} ayat ${ayah.numberInSurah}...`;
  audioPlayer.pause();
  audioPlayer.dataset.ayah = String(ayah.numberInSurah);
  audioPlayer.dataset.juzIndex = String(index);
  audioPlayer.dataset.qari = selectedQari;
  audioPlayer.dataset.audioMode = 'juz-ayah';
  setActiveTimedWord(null, null);
  setActiveJuzAudioAyah(index);
  audioPlayer.src = audioUrl;
  audioPlayer.load();
  applyPlaybackRate();
  updateAudioUi();
  audioPlayer.play().then(() => {
    if (operation !== audioOperation) return;
    audioStatusMessage = '';
    updateAudioUi();
    if (repeatAyahTarget() === 1) prefetchAudio(currentJuzData?.arabic[index + 1]?.audio?.[selectedQari]);
  }).catch(() => {
    if (operation !== audioOperation) return;
    setActiveJuzAudioAyah(null);
    audioStatusMessage = navigator.onLine ? `Audio ${ayah.surahName} ayat ${ayah.numberInSurah} gagal diputar. Periksa koneksi atau pilih qari lain.` : OFFLINE_AUDIO_HINT;
    updateAudioUi();
  });
}

function moveJuzAudio(offset) {
  const target = audioCurrentJuzIndex + offset;
  if (!currentJuzData || target < 0 || target >= currentJuzData.arabic.length) {
    audioStatusMessage = target < 0 ? 'Sudah di awal juz.' : 'Sudah di akhir juz.';
    updateAudioUi();
    return;
  }
  playJuzAyah(target);
}

async function playSynchronizedAyah(number) {
  const operation = ++audioOperation;
  audioCurrentAyah = number;
  setActiveTimedWord(null, null);
  setActiveAudioAyah(null);
  audioStatusMessage = `Menyiapkan ayat ${number}...`;
  updateAudioUi();
  try {
    const chapterAudio = await loadSynchronizedChapter(currentSurah.nomor);
    if (operation !== audioOperation) return;
    const timing = chapterAudio.timingsByAyah.get(number);
    if (!timing) throw new Error(`Timestamp ayat ${number} tidak tersedia.`);
    audioPlayer.pause();
    audioPlayer.dataset.ayah = String(number);
    audioPlayer.dataset.qari = SYNC_RECITER_ID;
    audioPlayer.dataset.audioMode = 'timed';
    if (audioPlayer.src !== chapterAudio.audioUrl) {
      await new Promise((resolve, reject) => {
        const onLoaded = () => { cleanup(); resolve(); };
        const onError = () => { cleanup(); reject(new Error('Audio surah gagal dimuat.')); };
        const cleanup = () => {
          audioPlayer.removeEventListener('loadedmetadata', onLoaded);
          audioPlayer.removeEventListener('error', onError);
        };
        audioPlayer.addEventListener('loadedmetadata', onLoaded, { once: true });
        audioPlayer.addEventListener('error', onError, { once: true });
        audioPlayer.src = chapterAudio.audioUrl;
        audioPlayer.load();
      });
    }
    if (operation !== audioOperation) return;
    audioPlayer.currentTime = timing.timestamp_from / 1000;
    audioStatusMessage = '';
    applyPlaybackRate();
    updateAudioUi();
    await audioPlayer.play();
  } catch (error) {
    if (operation !== audioOperation) return;
    audioStatusMessage = `${error.message} Coba ulangi atau pilih qari lain.`;
    updateAudioUi();
  }
}

// Mode sinkron kata memutar satu file surah; ulangi rentang dengan melompat kembali ke awal rentang.
function repeatTimedRange() {
  if (!synchronizedChapter || rangePlayCount + 1 >= repeatRangeTarget()) return false;
  const startTiming = synchronizedChapter.timingsByAyah.get(currentRange().start);
  if (!startTiming) return false;
  rangePlayCount += 1;
  audioPlayer.currentTime = startTiming.timestamp_from / 1000;
  if (audioPlayer.paused) audioPlayer.play().catch(() => {});
  return true;
}

function moveAudio(offset) {
  const range = currentRange();
  const target = audioCurrentAyah + offset;
  if (target < range.start || target > range.end) {
    audioStatusMessage = target < range.start ? 'Sudah di awal rentang.' : 'Sudah di akhir rentang.';
    updateAudioUi();
    return;
  }
  playAyah(target);
}

function formatAudioTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
}

function repeatStatusSuffix({ juz = false } = {}) {
  const parts = [];
  const timed = preferences.qari === SYNC_RECITER_ID && !juz;
  if (!timed && repeatAyahTarget() > 1) parts.push(`ulang ${Math.min(ayahPlayCount + 1, repeatAyahTarget())}/${repeatAyahTarget()}`);
  if (!juz && repeatRangeTarget() > 1) parts.push(`putaran ${Math.min(rangePlayCount + 1, repeatRangeTarget())}/${repeatRangeTarget()}`);
  return parts.length ? ` · ${parts.join(' · ')}` : '';
}

function updatePlayerChrome(prefix) {
  const playButton = document.querySelector(`#${prefix}audio-play`);
  const state = audioPlayer.paused ? 'paused' : 'playing';
  if (playButton.dataset.state !== state) {
    playButton.dataset.state = state;
    playButton.innerHTML = icon(audioPlayer.paused ? 'play' : 'pause');
    playButton.setAttribute('aria-label', audioPlayer.paused ? 'Putar audio' : 'Jeda audio');
  }
  const qariName = document.querySelector('.audio-qari-name');
  if (qariName) {
    const juzSync = prefix === 'juz-' && preferences.qari === SYNC_RECITER_ID;
    const name = juzSync ? 'Misyari Rasyid Al-Afasi' : RECITERS.find((reciter) => reciter.id === preferences.qari)?.name ?? '';
    const rate = Number(preferences.playbackRate) || 1;
    qariName.textContent = `${name}${rate !== 1 ? ` · ${String(rate).replace('.', ',')}×` : ''}`;
  }
}

function updateAudioUi() {
  const juzMode = Boolean(currentJuzData && document.querySelector('#juz-audio-play'));
  if (!juzMode && !document.querySelector('#audio-play')) return;
  const prefix = juzMode ? 'juz-' : '';
  updatePlayerChrome(prefix);
  const status = document.querySelector(`#${prefix}audio-status`);
  const time = document.querySelector(`#${prefix}audio-time`);
  const seek = document.querySelector(`#${prefix}audio-seek`);
  if (juzMode) {
    const note = document.querySelector('#juz-qari-note');
    if (note) note.textContent = preferences.qari === SYNC_RECITER_ID
      ? 'Di mode juz, audio memakai qari Mishari per ayat; sorotan kata tidak tersedia.'
      : 'Audio berlanjut otomatis hingga akhir juz.';
    const ayah = currentJuzData.arabic[audioCurrentJuzIndex];
    if (audioPlayer.dataset.audioMode === 'juz-ayah') setActiveJuzAudioAyah(audioCurrentJuzIndex);
    else setActiveJuzAudioAyah(null);
    if (status) status.textContent = audioStatusMessage
      || `${ayah.surahName} ${ayah.numberInSurah} · ${audioCurrentJuzIndex + 1}/${currentJuzData.arabic.length}${repeatStatusSuffix({ juz: true })}`;
    if (time) time.textContent = `${formatAudioTime(audioPlayer.currentTime)} / ${formatAudioTime(audioPlayer.duration)}`;
    if (seek) seek.value = Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0
      ? String((audioPlayer.currentTime / audioPlayer.duration) * 100)
      : '0';
    return;
  }
  const syncNote = document.querySelector('#qari-sync-note');
  if (syncNote) {
    const syncSelected = preferences.qari === SYNC_RECITER_ID;
    const isSyncPlaying = syncSelected && audioPlayer.dataset.audioMode === 'timed' && !audioPlayer.paused;
    syncNote.textContent = isSyncPlaying
      ? 'Sorotan kata aktif'
      : syncSelected
        ? 'Tekan putar untuk memulai sorotan kata.'
        : 'Sorotan kata tersedia pada qari Mishari sinkron.';
    syncNote.classList.toggle('is-active', isSyncPlaying);
  }
  if (audioPlayer.dataset.audioMode === 'timed' && synchronizedChapter && !audioStatusMessage) {
    setActiveAudioAyah(null);
    const currentMs = audioPlayer.currentTime * 1000;
    const range = currentRange();
    const startTiming = synchronizedChapter.timingsByAyah.get(range.start);
    const endTiming = synchronizedChapter.timingsByAyah.get(range.end);
    if (!audioPlayer.paused && endTiming && currentMs >= endTiming.timestamp_to) {
      if (!repeatTimedRange()) {
        rangePlayCount = 0;
        audioPlayer.pause();
        audioStatusMessage = 'Rentang selesai';
        setActiveTimedWord(null, null);
      }
    } else {
      const isInsideRange = startTiming && endTiming && currentMs >= startTiming.timestamp_from && currentMs < endTiming.timestamp_to;
      if (isInsideRange) {
        const currentTiming = [...synchronizedChapter.timingsByAyah.values()].find((timing) => currentMs >= timing.timestamp_from && currentMs < timing.timestamp_to);
        if (currentTiming) {
          const currentAyah = Number(currentTiming.verse_key.split(':')[1]);
          const segment = currentTiming.segments.find((item) => item.length >= 3 && currentMs >= item[1] && currentMs < item[2]);
          audioCurrentAyah = currentAyah;
          setActiveTimedWord(currentAyah, segment?.[0] ?? null);
        }
      } else if (audioPlayer.paused) {
        setActiveTimedWord(null, null);
      }
    }
    if (time) time.textContent = `${formatAudioTime(audioPlayer.currentTime)} / ${formatAudioTime(audioPlayer.duration)}`;
    if (seek) {
      const start = startTiming?.timestamp_from ?? 0;
      const end = endTiming?.timestamp_to ?? synchronizedChapter.duration;
      seek.value = end > start ? String(Math.max(0, Math.min(100, ((currentMs - start) / (end - start)) * 100))) : '0';
    }
  } else {
    if (audioPlayer.dataset.audioMode === 'ayah' && currentSurah) {
      setActiveAudioAyah(Number(audioPlayer.dataset.ayah));
    }
    if (time) time.textContent = `${formatAudioTime(audioPlayer.currentTime)} / ${formatAudioTime(audioPlayer.duration)}`;
    if (seek) seek.value = Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0 ? String((audioPlayer.currentTime / audioPlayer.duration) * 100) : '0';
  }
  if (status) status.textContent = audioStatusMessage || `Ayat ${audioCurrentAyah} dari ${currentSurah?.ayat.length ?? 0}${repeatStatusSuffix()}`;
}

function isInViewport(element, margin = 0) {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  return rect.bottom > -margin && rect.top < window.innerHeight + margin;
}

// Gulir ke ayat yang sedang dibacakan, tetapi hanya jika pengguna memang sedang mengikuti audio
// (ayat sebelumnya masih terlihat di layar), supaya tidak mengganggu saat ia membaca bagian lain.
// Margin negatif memperhitungkan pemutar audio yang menempel di bawah layar.
function followAudio(previous, next) {
  if (!next || isInViewport(next, -130)) return;
  if (previous && !isInViewport(previous, 120)) return;
  next.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function setActiveTimedWord(ayahNumber, wordPosition) {
  const previous = document.querySelector('.sync-quran-word.is-audio-active, .mushaf-word.is-audio-active');
  const next = ayahNumber === null || wordPosition === null
    ? null
    : verseNode(ayahNumber)?.querySelector(`.sync-quran-word[data-word-position="${wordPosition}"]`)
      ?? document.querySelector(`.mushaf-word[data-key="${currentSurah?.nomor}:${ayahNumber}"][data-word-position="${wordPosition}"]`);
  if (previous === next) return;
  previous?.classList.remove('is-audio-active');
  next?.classList.add('is-audio-active');
  if (next?.classList.contains('mushaf-word')) {
    followMushaf(previous, next);
    return;
  }
  const previousVerse = previous?.closest('.verse');
  const nextVerse = next?.closest('.verse');
  if (nextVerse && nextVerse !== previousVerse) followAudio(previousVerse, nextVerse);
}

function setActiveAudioAyah(ayahNumber) {
  if (setActiveMushafKey(ayahNumber === null || !currentSurah ? null : `${currentSurah.nomor}:${ayahNumber}`)) return;
  const previous = document.querySelector('.verse.audio-ayah-active');
  const next = ayahNumber === null
    ? null
    : verseNode(ayahNumber);
  if (previous === next) return;
  previous?.classList.remove('audio-ayah-active');
  next?.classList.add('audio-ayah-active');
  followAudio(previous, next);
}

function setActiveJuzAudioAyah(index) {
  if (setActiveMushafKey(index === null ? null : juzAyahKey(index))) return;
  const previous = document.querySelector('.juz-verse.audio-ayah-active');
  const next = index === null ? null : document.querySelector(`.juz-verse[data-juz-ayah="${index}"]`);
  if (previous === next) return;
  previous?.classList.remove('audio-ayah-active');
  next?.classList.add('audio-ayah-active');
  followAudio(previous, next);
}

/* ---------- Dialog, pengaturan, dan penggambaran ulang ---------- */

function openDialog(dialog) {
  if (!dialog || dialog.open) return;
  // Safari lama (iOS < 15.4) belum mendukung showModal.
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function closeDialog(dialog) {
  if (!dialog?.open) return;
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

// Menutup dialog saat area gelap di luarnya diketuk.
function closeOnBackdrop(dialog) {
  dialog?.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
    if (!inside) closeDialog(dialog);
  });
}

function bindShell() {
  // Tombol tema di bilah atas berputar: terang → gelap → sepia.
  document.querySelector('#theme-button').addEventListener('click', () => {
    const cycle = ['light', 'dark', 'sepia'];
    preferences.theme = cycle[(cycle.indexOf(resolvedTheme()) + 1) % cycle.length];
    setTheme();
    showToast(`Tema ${THEMES.find(([value]) => value === preferences.theme)[1].toLowerCase()}`);
  });
  document.querySelectorAll('[data-theme-choice]').forEach((button) => button.addEventListener('click', () => {
    preferences.theme = button.dataset.themeChoice;
    setTheme();
  }));
  document.querySelector('#settings-button').addEventListener('click', () => openSettings());
  document.querySelector('#install-button').addEventListener('click', handleInstallClick);
  document.querySelector('#offline-clear')?.addEventListener('click', async () => {
    if (!confirm('Hapus semua audio offline dari perangkat ini?')) return;
    await deleteAllAudio();
    syncOfflineTotal();
    drawOfflineAudio();
    showToast('Semua audio offline dihapus');
  });
  closeOnBackdrop(document.querySelector('#install-dialog'));
  updateInstallButton();
  const dialog = document.querySelector('#settings-dialog');
  closeOnBackdrop(dialog);
  closeOnBackdrop(document.querySelector('#tools-sheet'));
  dialog.querySelectorAll('[data-size]').forEach((button) => button.addEventListener('click', () => setMushafSize(button.dataset.size)));
  dialog.querySelectorAll('[data-script]').forEach((button) => button.addEventListener('click', () => setScript(button.dataset.script)));
  dialog.querySelectorAll('[data-pref]').forEach((input) => input.addEventListener('change', () => {
    preferences[input.dataset.pref] = input.checked;
    savePreferences();
    refreshView();
  }));
}

/* ---------- Pasang aplikasi (PWA) ---------- */

let deferredInstallPrompt = null;
const userAgent = navigator.userAgent;
const isIos = /iphone|ipad|ipod/i.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(userAgent);

function isInstalledApp() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

// Tombol tampil bila browser siap memasang, atau di HP (iPhone tidak punya tombol pasang otomatis,
// jadi tombol membuka panduan). Disembunyikan bila sudah dibuka sebagai aplikasi.
function updateInstallButton() {
  const button = document.querySelector('#install-button');
  if (!button) return;
  button.hidden = isInstalledApp() || !(deferredInstallPrompt || isIos || isAndroid);
}

function installStepsMarkup() {
  const step = (iconName, html) => `<li><span class="install-step-icon">${icon(iconName)}</span><span>${html}</span></li>`;
  if (!window.isSecureContext) {
    return `<p class="install-lead">Pemasangan hanya bisa dari alamat aman (https). Buka <strong>https://alquran.pesantrenperadaban.my.id</strong> di HP, lalu tekan tombol <strong>Pasang</strong> lagi.</p>`;
  }
  if (isIos) {
    const inSafari = /safari/i.test(userAgent) && !/crios|fxios|edgios/i.test(userAgent);
    return `<p class="install-lead">Di iPhone/iPad, aplikasi dipasang lewat menu Bagikan${inSafari ? ' Safari' : ''}:</p>
      <ol class="install-steps">
        ${step('shareIos', `Ketuk tombol <strong>Bagikan</strong> ${inSafari ? 'di bagian bawah layar' : 'di bilah alamat'}.`)}
        ${step('plusSquare', 'Gulir ke bawah, pilih <strong>Tambahkan ke Layar Utama</strong>.')}
        ${step('download', 'Ketuk <strong>Tambah</strong> di pojok kanan atas. Ikon Alsyams Qur\'an akan muncul di layar utama.')}
      </ol>`;
  }
  return `<p class="install-lead">Browser belum menampilkan jendela pemasangan otomatis. Pasang lewat menu browser:</p>
    <ol class="install-steps">
      ${step('dots', `Ketuk menu <strong>⋮</strong> di pojok ${isAndroid ? 'kanan atas' : 'kanan atas browser'}.`)}
      ${step('download', 'Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.')}
      ${step('plusSquare', 'Konfirmasi dengan <strong>Instal</strong>. Aplikasi bisa dibuka dari layar utama, juga saat offline.')}
    </ol>`;
}

async function handleInstallClick() {
  if (deferredInstallPrompt && !isIos) {
    const promptEvent = deferredInstallPrompt;
    try {
      await promptEvent.prompt();
      // Jendela pemasangan hanya bisa dipakai sekali.
      deferredInstallPrompt = null;
      const choice = await promptEvent.userChoice.catch(() => null);
      if (choice?.outcome === 'accepted') showToast('Aplikasi sedang dipasang...');
      updateInstallButton();
      return;
    } catch {
      // Browser menolak menampilkan jendela pemasangan: tampilkan panduan manual.
    }
  }
  const dialog = document.querySelector('#install-dialog');
  dialog.querySelector('.install-body').innerHTML = installStepsMarkup();
  openDialog(dialog);
}

/* Ajakan pasang di HP: kartu kecil di bawah beranda bila aplikasi belum dipasang. Bisa ditutup
   ("Nanti"), lalu tidak muncul lagi selama 7 hari. Tidak tampil di aplikasi yang sudah terpasang. */
const INSTALL_LATER_KEY = 'nurquran-install-later';
const INSTALL_LATER_DAYS = 7;
let installBannerTimer = 0;

function installBannerAllowed() {
  if (isInstalledApp() || !(isIos || isAndroid || deferredInstallPrompt)) return false;
  if (!(isIos || isAndroid) && !window.matchMedia('(max-width: 900px)').matches) return false;
  if (!document.querySelector('.index-layout')) return false;
  let later = 0;
  try { later = Number(localStorage.getItem(INSTALL_LATER_KEY)) || 0; } catch { /* anggap belum pernah */ }
  return Date.now() - later > INSTALL_LATER_DAYS * 86400000;
}

function hideInstallBanner() {
  const banner = document.querySelector('#install-banner');
  if (!banner) return;
  banner.classList.remove('visible');
  setTimeout(() => banner.remove(), 300);
}

function showInstallBanner() {
  if (document.querySelector('#install-banner') || !installBannerAllowed()) return;
  const hint = isIos ? 'Tambahkan ke layar utama lewat menu Bagikan' : 'Buka lebih cepat dari layar utama';
  document.body.insertAdjacentHTML('beforeend', `<aside class="install-banner" id="install-banner" aria-labelledby="install-banner-title">
    <img src="/icon-192.png" alt="" width="52" height="52">
    <div><strong id="install-banner-title">Pasang Alsyams Qur'an</strong><span>${hint}. Ringan, bisa offline, tanpa iklan.</span></div>
    <div class="install-banner-actions"><button type="button" class="install-banner-later" data-install-later>Nanti</button><button type="button" class="install-banner-go" data-install-go>${icon('download')}Pasang</button></div>
  </aside>`);
  const banner = document.querySelector('#install-banner');
  banner.querySelector('[data-install-later]').addEventListener('click', () => {
    try { localStorage.setItem(INSTALL_LATER_KEY, String(Date.now())); } catch { /* cukup ditutup */ }
    hideInstallBanner();
  });
  banner.querySelector('[data-install-go]').addEventListener('click', () => {
    hideInstallBanner();
    handleInstallClick();
  });
  requestAnimationFrame(() => requestAnimationFrame(() => banner.classList.add('visible')));
}

// Muncul beberapa detik setelah beranda terbuka, agar tidak menutupi tampilan pertama.
function scheduleInstallBanner(delay = 4000) {
  clearTimeout(installBannerTimer);
  installBannerTimer = setTimeout(showInstallBanner, delay);
}

window.addEventListener('beforeinstallprompt', (event) => {
  // Simpan agar jendela pemasangan muncul saat pengguna menekan tombol "Pasang".
  event.preventDefault();
  deferredInstallPrompt = event;
  updateInstallButton();
  scheduleInstallBanner(2500);
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  hideInstallBanner();
  updateInstallButton();
  closeDialog(document.querySelector('#install-dialog'));
  showToast('Alsyams Qur\'an terpasang di perangkat ini');
});

function syncOfflineTotal() {
  const bytes = totalDownloadedBytes();
  const label = document.querySelector('#offline-total');
  if (label) label.textContent = bytes ? `${formatMb(bytes)} audio tersimpan di perangkat` : 'Unduh per surah/juz lewat tombol Alat saat membaca';
  const clear = document.querySelector('#offline-clear');
  if (clear) clear.hidden = !bytes;
}

function syncSettingsDialog() {
  syncOfflineTotal();
  syncDataSummary();
  const dialog = document.querySelector('#settings-dialog');
  dialog.querySelectorAll('[data-pref]').forEach((input) => { input.checked = Boolean(preferences[input.dataset.pref]); });
  dialog.querySelectorAll('[data-script]').forEach((button) => {
    button.classList.toggle('selected', button.dataset.script === preferences.script);
    button.setAttribute('aria-pressed', String(button.dataset.script === preferences.script));
  });
  dialog.querySelectorAll('[data-size]').forEach((button) => {
    button.classList.toggle('selected', button.dataset.size === preferences.mushafSize);
    button.setAttribute('aria-pressed', String(button.dataset.size === preferences.mushafSize));
  });
  const mushafRow = dialog.querySelector('.setting-mushaf-size');
  if (mushafRow) mushafRow.hidden = !inMushafReader();
  ['arabicLevel', 'translationLevel'].forEach((key) => {
    dialog.querySelectorAll(`[data-text-size="${key}"]`).forEach((input) => { input.value = String(preferences[key]); });
    dialog.querySelectorAll(`[data-text-size-value="${key}"]`).forEach((output) => { output.textContent = textSizeValueText(key); });
  });
}

function openSettings() {
  syncSettingsDialog();
  openDialog(document.querySelector('#settings-dialog'));
}

/* ---------- Data & privasi: cadangkan, pulihkan, hapus ---------- */

const LAST_BACKUP_KEY = 'nurquran-last-backup';
const NOTICE_KEY = 'nurquran-notice'; // sessionStorage: pesan yang ditampilkan setelah halaman dimuat ulang
let pendingBackup = null;

function formatLongDate(date) {
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function syncDataSummary() {
  const summary = document.querySelector('#data-summary');
  if (!summary) return;
  let lines = [];
  try { lines = summarizeData(dataFromStorage(localStorage)); } catch { /* penyimpanan diblokir */ }
  const last = new Date(localStorage.getItem(LAST_BACKUP_KEY) ?? '');
  const lastText = Number.isNaN(last.getTime()) ? 'Belum pernah dicadangkan.' : `Cadangan terakhir: ${formatLongDate(last)}.`;
  summary.textContent = lines.length ? `${lastText} Tersimpan: ${lines.slice(0, 3).join(' · ')}${lines.length > 3 ? ' · dan lainnya' : ''}.` : 'Belum ada data yang tersimpan di perangkat ini.';
  document.querySelector('[data-data-clear]')?.toggleAttribute('hidden', !lines.length && !totalDownloadedBytes());
}

function dataListMarkup(lines) {
  return lines.length
    ? `<ul class="data-list">${lines.map((line) => `<li>${icon('check')}<span>${escapeHtml(line)}</span></li>`).join('')}</ul>`
    : '<p class="data-empty">Tidak ada data.</p>';
}

function openDataDialog(mode) {
  const dialog = document.querySelector('#data-dialog');
  if (!dialog) return;
  const head = (eyebrow, title) => `<form method="dialog" class="settings-head"><div><span class="eyebrow">${eyebrow}</span><h2 id="data-dialog-title">${title}</h2></div><button class="icon-button" aria-label="Tutup">${icon('close')}</button></form>`;
  const backupFirst = '<button type="button" class="text-button" data-backup-export>' + `${icon('download')}Cadangkan data saat ini dulu</button>`;
  if (mode === 'restore' && pendingBackup) {
    const when = pendingBackup.exportedAt ? formatLongDate(pendingBackup.exportedAt) : 'tanggal tidak diketahui';
    dialog.innerHTML = `${head('PULIHKAN DATA', 'Pulihkan dari cadangan?')}
      <p class="data-lead">Cadangan tanggal <strong>${escapeHtml(when)}</strong> berisi:</p>
      ${dataListMarkup(summarizeData(pendingBackup.data))}
      <p class="data-warning">Data yang sekarang ada di perangkat ini akan <strong>diganti</strong> dengan isi cadangan.</p>
      <div class="data-dialog-actions">${backupFirst}<button type="button" class="primary-button" data-backup-confirm>Pulihkan</button></div>`;
  } else {
    let lines = [];
    try { lines = summarizeData(dataFromStorage(localStorage)); } catch { /* penyimpanan diblokir */ }
    const audio = totalDownloadedBytes();
    if (audio) lines.push(`Audio offline ${formatMb(audio)}`);
    lines.push('Salinan teks Al-Qur’an, tafsir, dan indeks pencarian untuk offline (diunduh lagi saat dibuka)');
    dialog.innerHTML = `${head('HAPUS DATA', 'Hapus semua data?')}
      <p class="data-lead">Yang akan dihapus dari perangkat ini:</p>
      ${dataListMarkup(lines)}
      <p class="data-warning">Tindakan ini <strong>tidak bisa dibatalkan</strong>. Simpan cadangan dulu bila data ingin dipakai lagi.</p>
      <div class="data-dialog-actions">${backupFirst}<button type="button" class="primary-button danger" data-data-clear-confirm>Hapus semua</button></div>`;
  }
  openDialog(dialog);
}

async function exportBackup() {
  try {
    const now = new Date();
    localStorage.setItem(LAST_BACKUP_KEY, now.toISOString());
    const backup = collectBackup(localStorage, { now, appVersion: APP_VERSION });
    const name = backupFileName(now);
    const blob = new Blob([JSON.stringify(backup, null, 1)], { type: 'application/json' });
    const file = typeof File === 'function' ? new File([blob], name, { type: 'application/json' }) : null;
    // Di HP, menu Bagikan memudahkan menyimpan ke Drive, WhatsApp, atau File. Di komputer langsung diunduh.
    if ((isIos || isAndroid) && file && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Cadangan Alsyams Qur\'an' });
        showToast('Cadangan siap disimpan');
        syncDataSummary();
        return;
      } catch (error) {
        if (error?.name === 'AbortError') {
          syncDataSummary();
          return;
        }
      }
    }
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    showToast('Cadangan diunduh');
    syncDataSummary();
  } catch {
    showToast('Cadangan tidak dapat dibuat di perangkat ini');
  }
}

async function readBackupFile(file) {
  if (!file) return;
  try {
    pendingBackup = parseBackup(await file.text());
    openDataDialog('restore');
  } catch (error) {
    pendingBackup = null;
    showToast(error.message || 'File cadangan tidak dapat dibaca');
  }
}

function reloadWithNotice(message) {
  try { sessionStorage.setItem(NOTICE_KEY, message); } catch { /* pesan opsional */ }
  window.location.reload();
}

function confirmRestore() {
  if (!pendingBackup) return;
  try {
    restoreBackup(localStorage, pendingBackup);
    pendingBackup = null;
    reloadWithNotice('Data berhasil dipulihkan');
  } catch (error) {
    showToast(error.message || 'Cadangan tidak dapat dipulihkan');
  }
}

async function confirmClearData() {
  try {
    await deleteAllAudio().catch(() => {});
    if ('caches' in window) await caches.delete(DATA_CACHE).catch(() => {});
    clearAppData(localStorage);
    reloadWithNotice('Semua data di perangkat ini telah dihapus');
  } catch {
    showToast('Data tidak dapat dihapus');
  }
}

// Dipasang sekali di document (halaman digambar ulang setiap pindah menu).
function bindDataSettings() {
  document.addEventListener('change', (event) => {
    const input = event.target;
    if (input?.id !== 'backup-file') return;
    readBackupFile(input.files?.[0]);
    input.value = '';
  });
  document.addEventListener('click', (event) => {
    const dataDialog = document.querySelector('#data-dialog');
    if (event.target === dataDialog) {
      const rect = dataDialog.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) closeDialog(dataDialog);
      return;
    }
    if (event.target.closest('[data-backup-export]')) exportBackup();
    else if (event.target.closest('[data-backup-import]')) document.querySelector('#backup-file')?.click();
    else if (event.target.closest('[data-data-clear]')) openDataDialog('clear');
    else if (event.target.closest('[data-backup-confirm]')) confirmRestore();
    else if (event.target.closest('[data-data-clear-confirm]')) confirmClearData();
    const infoOpen = event.target.closest('[data-info-open]');
    if (infoOpen) openInfoSheet(infoOpen.dataset.infoOpen);
    else if (event.target.closest('[data-info-close]')) closeDialog(document.querySelector('#info-sheet'));
    else if (event.target.id === 'info-sheet') {
      const rect = event.target.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) closeDialog(event.target);
    }
  });
}

// Halaman "Sumber & data" dan "Kebijakan privasi": modulnya dimuat saat pertama dibuka.
async function openInfoSheet(kind) {
  let module;
  try {
    module = await import('./info-sheet.js');
  } catch {
    showToast('Halaman ini belum dapat dibuka. Periksa koneksi, lalu coba lagi.');
    return;
  }
  const status = kind === 'privacy' ? null : await module.collectDataStatus();
  const markup = module.infoSheetMarkup(kind, {
    appVersion: APP_VERSION, status, audioBytes: totalDownloadedBytes(), closeIcon: icon('close'),
  });
  const existing = document.querySelector('#info-sheet');
  if (existing?.open) {
    // Pindah tab di dalam lembar yang sama: isi diganti tanpa menutup.
    const template = document.createElement('template');
    template.innerHTML = markup;
    existing.innerHTML = template.content.firstElementChild.innerHTML;
    existing.querySelector(`[data-info-open="${kind}"]`)?.focus();
    existing.scrollTop = 0;
    return;
  }
  existing?.remove();
  document.body.insertAdjacentHTML('beforeend', markup);
  openDialog(document.querySelector('#info-sheet'));
}

function showPendingNotice() {
  try {
    const message = sessionStorage.getItem(NOTICE_KEY);
    if (!message) return;
    sessionStorage.removeItem(NOTICE_KEY);
    setTimeout(() => showToast(message), 300);
  } catch { /* abaikan */ }
}

function selectorFor(element) {
  if (!element || element === document.body) return null;
  if (element.id) return `#${CSS.escape(element.id)}`;
  if (element.dataset.choice) return `[data-choice="${element.dataset.choice}"][data-value="${element.dataset.value}"]`;
  if (element.dataset.script) return `[data-script="${element.dataset.script}"]`;
  if (element.dataset.size) return `[data-size="${element.dataset.size}"]`;
  if (element.dataset.pref) return `[data-pref="${element.dataset.pref}"]`;
  return null;
}

// Menggambar ulang halaman tanpa memuat ulang data: posisi gulir, dialog yang terbuka,
// dan fokus dipulihkan agar pengguna bisa mengubah beberapa pilihan berturut-turut.
function redrawPreservingUi(draw) {
  const scrollY = window.scrollY;
  const openDialogElement = document.querySelector('dialog[open]');
  const openId = openDialogElement?.id;
  const dialogScroll = openDialogElement?.scrollTop ?? 0;
  const focusSelector = selectorFor(document.activeElement);
  draw();
  window.scrollTo(0, scrollY);
  if (!openId) return;
  const dialog = document.getElementById(openId);
  if (openId === 'settings-dialog') syncSettingsDialog();
  openDialog(dialog);
  dialog.scrollTop = dialogScroll;
  if (focusSelector) dialog.querySelector(focusSelector)?.focus({ preventScroll: true });
}

function refreshView() {
  if (currentSurah && document.querySelector('#verse-list')) {
    redrawPreservingUi(() => drawReader(lastReadAyahOfCurrentSurah() || 1, { scroll: false }));
  } else if (currentJuzData && document.querySelector('.juz-page')) {
    redrawPreservingUi(() => drawJuz());
  } else {
    syncSettingsDialog();
  }
}

let toastTimer = null;
// action (opsional): { label, run } menampilkan tombol di notifikasi, mis. "Batalkan".
function showToast(message, action = null) {
  const toast = document.querySelector('.toast');
  if (!toast) return;
  // Pesan berhasil diberi tanda centang; kegagalan, permintaan, dan proses berjalan tampil tanpa ikon.
  const plain = /tidak dapat|gagal|terhenti|^pilih|^menyiapkan|sedang dipasang|^versi baru/i.test(message);
  toast.innerHTML = `${plain ? '' : icon('check')}<span>${escapeHtml(message)}</span>${action ? `<button type="button" class="toast-action">${escapeHtml(action.label)}</button>` : ''}`;
  toast.classList.toggle('has-action', Boolean(action));
  toast.querySelector('.toast-action')?.addEventListener('click', () => {
    clearTimeout(toastTimer);
    toast.classList.remove('visible', 'has-action');
    action.run();
  }, { once: true });
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  // Notifikasi bertombol tampil lebih lama agar sempat ditekan.
  toastTimer = setTimeout(() => toast.classList.remove('visible', 'has-action'), action ? 5000 : 2600);
}

document.addEventListener('keydown', (event) => {
  const book = document.querySelector('.mushaf-book');
  if (book && (event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !event.altKey && !event.ctrlKey && !event.metaKey
    && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && !document.querySelector('dialog[open]')) {
    event.preventDefault();
    // Mushaf dibaca dari kanan ke kiri: panah kiri = halaman berikutnya.
    stepBook(book, event.key === 'ArrowLeft' ? 1 : -1);
    return;
  }
  const search = document.querySelector('#surah-search');
  if (event.key === '/' && search && !search.closest('[hidden]')
    && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
    event.preventDefault();
    search.focus();
  }
});

// Mode fokus: bilah alat baca yang menempel disembunyikan saat menggulir turun, muncul lagi saat naik.
let lastScrollY = window.scrollY;
window.addEventListener('scroll', () => {
  const y = window.scrollY;
  const delta = y - lastScrollY;
  if (Math.abs(delta) < 8) return;
  lastScrollY = y;
  const bar = document.querySelector('.reader-page:not(.mushaf-mode) #reading-tools');
  if (!bar) return;
  const jumpOpen = document.querySelector('#jump-panel:not([hidden])');
  const hide = delta > 0 && bar.classList.contains('is-stuck') && !jumpOpen && !bar.contains(document.activeElement);
  bar.classList.toggle('tools-away', hide);
}, { passive: true });

try { sessionStorage.removeItem('nurquran-recovered'); } catch { /* Abaikan. */ }
bindDataSettings();
showPendingNotice();
applyScript();
setTheme();
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }));
  // Versi baru terpasang: tidak dimuat ulang paksa. Versi baru dipakai saat pindah halaman,
  // atau langsung bila pengguna menekan "Perbarui".
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type !== 'app-updated') return;
    showToast('Versi baru Alsyams Qur\'an tersedia', { label: 'Perbarui', run: () => window.location.reload() });
  });
}
// Halaman surah dan juz dibuka langsung, tanpa menggambar beranda lebih dulu (lebih cepat, dan beranda
// tidak terlihat sekilas). Daftar surah tetap dimuat di latar untuk nama surah sebelum/sesudah.
function startApp() {
  if (requestedSurah > 0 && requestedSurah < 115) {
    const number = requestedSurah;
    requestedSurah = 0;
    getJson(`${API_ID}/surat`).then((result) => { if (!surahs.length) surahs = result.data; }).catch(() => {});
    renderReader(number);
  } else if (requestedJuz > 0 && requestedJuz < 31) {
    const number = requestedJuz;
    requestedJuz = 0;
    renderJuz(number);
  } else {
    renderIndex();
  }
}
startApp();
syncMutabaahBadge();
scheduleInstallBanner();
// Hari berganti atau isian diubah di jendela lain: perbarui pengingat saat aplikasi dibuka lagi.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refreshMutabaahReminder(); });
