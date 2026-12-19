// Tab Arba'in Nawawi. Dimuat terpisah saat tabnya dibuka, agar tidak ikut memperlambat tampilan pertama.
import { arbainMatcher, weeklyIndex } from './daily.js';
import { icon } from './icons.js';
import { shareTextImage, textImageFits } from './share.js';
import {
  closeDialog, escapeHtml, openDialog, preferences, readJson, savePreferences,
  showToast,
} from './main.js';

let arbainFilter = 'all'; // saringan daftar hadis: all | belum | hafal
const arbainReader = { number: 1, revealed: false }; // hadis yang sedang dibuka di tampilan baca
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

function arbainCatalogMarkup() {
  return `      <div class="section-heading"><div><span class="eyebrow">HADIS PILIHAN IMAM AN-NAWAWI</span><h2>Arba’in Nawawi <span class="count-badge">42</span></h2></div></div>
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
      ${arbainReaderMarkup()}`;
}

export function openArbain() {
  const section = document.querySelector('#arbain-catalog');
  if (!section) return;
  if (!section.querySelector('#arbain-list')) {
    section.innerHTML = arbainCatalogMarkup();
    bindArbain();
  }
  drawArbain();
}
