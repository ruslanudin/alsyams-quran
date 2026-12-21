// Tampilan Mutabaah Yaumiyah (tab "Mutabaah"): isian harian, rekap, dan pengaturan.
// Dimuat saat tab pertama kali dibuka. Logika dan penyimpanan ada di mutabaah.js.
import { icon } from './icons.js';
import { localDayString, shiftDay } from './daily.js';
import {
  GROUPS, ROLES, CUSTOM_TYPES, ITEMS, loadState, saveState, applyRole, groupedItems, activeItems, valueOf, setValue,
  setParaf, clearParaf, changedAfterParaf, dayScore, weekStart, daysBetween, streak, summarize, formatDayLong,
  formatDayShort, weekdayShort, rangeLabel, shareText, addCustomItem, removeCustomItem, setItemEnabled, setTarget,
  setWeekNote, itemById, targetOf, defaultState, normalizeState, profileFields, profileLine, MUTABAAH_KEY,
  MUTABAAH_NOTIFY_KEY, NOTIFY_HOUR,
} from './mutabaah.js';

const HADITH_AR = 'أَحَبُّ الْأَعْمَالِ إِلَى اللَّهِ أَدْوَمُهَا وَإِنْ قَلَّ';
const HADITH_ID = '“Amalan yang paling dicintai Allah ialah yang paling rutin, walaupun sedikit.” (HR. Bukhari dan Muslim)';
const PRINT_MAX_DAYS = 31;

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const today = () => localDayString(new Date());
const timeText = (at) => new Date(at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

const ui = {
  root: null,
  ctx: null,
  state: defaultState(),
  view: 'isi',
  day: today(),
  range: 'pekan',
  start: '',
  end: '',
  saveTimer: 0,
  editingProfile: false,
  profileLater: false,
};

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

function persist(next, { render = true } = {}) {
  ui.state = next;
  try {
    saveState(ui.state, localStorage, today());
  } catch {
    ui.ctx.showToast('Catatan tidak dapat disimpan di perangkat ini');
  }
  if (render) draw();
  ui.ctx.onChange?.();
}

// Teks (identitas, muhasabah) disimpan sesudah berhenti mengetik, tanpa menggambar ulang agar kursor tidak lompat.
function persistQuietly(next) {
  ui.state = next;
  clearTimeout(ui.saveTimer);
  ui.saveTimer = setTimeout(() => {
    try { saveState(ui.state, localStorage, today()); } catch { ui.ctx.showToast('Catatan tidak dapat disimpan di perangkat ini'); }
    ui.ctx.onChange?.();
  }, 400);
}

function role() {
  return ROLES[ui.state.role ?? 'umum'];
}

/* ---------- Isian harian ---------- */

function welcomeMarkup() {
  const option = (key, description) => `<button type="button" class="data-action mutabaah-role" data-mt-role="${key}">${icon(key === 'santri' ? 'book' : key === 'asatidz' ? 'star' : 'heart')}<span><strong>${ROLES[key].label}</strong><small>${description}</small></span></button>`;
  return `<div class="mutabaah-welcome">
    <p class="mutabaah-hadith" lang="ar" dir="rtl">${HADITH_AR}</p>
    <p class="mutabaah-hadith-id">${HADITH_ID}</p>
    <p class="mutabaah-lead">Catat shalat, tilawah, dzikir, dan amalan lain setiap hari, lalu lihat rekapnya per pekan atau per bulan. Pilih peran untuk susunan awal:</p>
    <div class="mutabaah-roles">
      ${option('santri', 'Lengkap, dengan paraf orang tua/wali setiap hari')}
      ${option('asatidz', 'Untuk ustadz dan ustadzah')}
      ${option('umum', 'Untuk siapa saja')}
    </div>
    <p class="mutabaah-small">${icon('lock')}Susunan amalan bisa diubah kapan saja di Atur. Catatan hanya tersimpan di perangkat ini.</p>
  </div>`;
}

function weekStripMarkup() {
  const start = weekStart(ui.day);
  const now = today();
  const items = activeItems(ui.state);
  return `<div class="mutabaah-week" role="group" aria-label="Pilih hari">${daysBetween(start, shiftDay(start, 6)).map((day) => {
    const future = day > now;
    const { percent, filled } = dayScore(ui.state, day, items);
    const selected = day === ui.day;
    const label = `${formatDayLong(day)}${future ? '' : `, ${filled ? `${percent}%` : 'belum diisi'}`}`;
    return `<button type="button" class="mutabaah-day${selected ? ' selected' : ''}${filled ? ' filled' : ''}" data-mt-day="${day}" ${future ? 'disabled' : ''} aria-pressed="${selected}" aria-label="${escapeHtml(label)}" style="--p:${future ? 0 : percent}">
      <small>${weekdayShort(day)}</small><span class="mutabaah-ring"><b>${Number(day.slice(8))}</b></span></button>`;
  }).join('')}</div>`;
}

function hintMarkup(item, value) {
  if (value) return '';
  if (item.id === 'tilawah') {
    const pages = Number(readJson('nurquran-progress', {})?.days?.[ui.day]) || 0;
    const rounded = Math.round(pages);
    if (rounded >= 1) return `<button type="button" class="mutabaah-hint" data-mt-use="tilawah" data-value="${rounded}">${icon('book')}Terbaca di aplikasi ± ${rounded} halaman · Pakai</button>`;
  }
  if (item.id === 'dzikir-pagi' || item.id === 'dzikir-petang') {
    const period = item.id === 'dzikir-pagi' ? 'pagi' : 'petang';
    const done = readJson('nurquran-almatsurat-history', {})?.[ui.day]?.[period]?.length;
    if (done) return `<button type="button" class="mutabaah-hint" data-mt-use="${item.id}" data-value="1">${icon('check')}Selesai di Al-Ma’tsurat · Tandai</button>`;
    if (ui.day === today()) return `<a class="mutabaah-hint" href="/?kategori=almatsurat&amp;waktu=${period}">${icon(period === 'pagi' ? 'sunrise' : 'sunset')}Baca Al-Ma’tsurat ${period}</a>`;
  }
  return '';
}

function targetText(item) {
  if (item.type === 'check') return item.bonus ? 'Bila dikerjakan' : '';
  return `Target ${item.target} ${item.unit}`;
}

function controlMarkup(item, value) {
  const label = escapeHtml(item.label);
  if (item.type === 'check') {
    return `<button type="button" class="mutabaah-check${value ? ' on' : ''}" data-mt-toggle="${item.id}" data-focus-key="toggle-${item.id}" aria-pressed="${Boolean(value)}" aria-label="${label}">${icon('check')}</button>`;
  }
  const max = item.max ?? 999;
  return `<div class="mutabaah-stepper${value >= item.target ? ' reached' : ''}">
    <button type="button" data-mt-step="${item.id}" data-delta="-1" data-focus-key="minus-${item.id}" aria-label="Kurangi ${label}" ${value <= 0 ? 'disabled' : ''}>${icon('minus')}</button>
    <input type="number" inputmode="numeric" min="0" max="${max}" step="1" value="${value}" data-mt-input="${item.id}" data-focus-key="input-${item.id}" aria-label="${label}, jumlah ${escapeHtml(item.unit)}">
    <button type="button" data-mt-step="${item.id}" data-delta="1" data-focus-key="plus-${item.id}" aria-label="Tambah ${label}" ${value >= max ? 'disabled' : ''}>${icon('plus')}</button>
    <span class="mutabaah-unit">${escapeHtml(item.unit)}</span>
  </div>`;
}

function parafMarkup() {
  const { paraf } = ui.state;
  if (!paraf.enabled) return '';
  const entry = ui.state.days[ui.day];
  const label = escapeHtml(paraf.label);
  if (entry?.p) {
    return `<section class="mutabaah-paraf done" aria-label="Paraf ${label}">
      <span class="mutabaah-paraf-mark">${icon('check')}</span>
      <div><strong>Diparaf ${label.toLowerCase()}${entry.p.by ? `: ${escapeHtml(entry.p.by)}` : ''}</strong><small>Pukul ${timeText(entry.p.at)}${changedAfterParaf(ui.state, ui.day) ? ' · <em>isian diubah setelah diparaf</em>' : ''}</small></div>
      <button type="button" class="text-button" data-mt-unparaf>Batalkan</button>
    </section>`;
  }
  return `<section class="mutabaah-paraf" aria-label="Paraf ${label}">
    <div><strong>Paraf ${label}</strong><small>Setelah memeriksa isian hari ini, ${label.toLowerCase()} menulis nama lalu menekan Paraf.</small></div>
    <div class="mutabaah-paraf-form"><input type="text" maxlength="40" placeholder="Nama pemaraf" value="${escapeHtml(paraf.signer)}" data-mt-signer aria-label="Nama ${label}"><button type="button" class="primary-button" data-mt-paraf>${icon('edit')}Paraf</button></div>
  </section>`;
}

function weekNotesMarkup() {
  const start = weekStart(ui.day);
  const notes = ui.state.weeks[start] ?? {};
  const field = (key, label, placeholder) => `<label class="mutabaah-field"><span>${label}</span><textarea rows="2" maxlength="500" data-mt-week="${key}" placeholder="${placeholder}">${escapeHtml(notes[key] ?? '')}</textarea></label>`;
  const filled = Boolean(notes.best || notes.improve || notes.next);
  const endOfWeek = ui.day >= shiftDay(start, 5);
  return `<details class="mutabaah-notes" ${filled || endOfWeek ? 'open' : ''}>
    <summary>${icon('note')}<span><strong>Muhasabah pekan ini</strong><small>${rangeLabel(start, shiftDay(start, 6))} · isi di akhir pekan, singkat dan jujur</small></span>${icon('chevronDown')}</summary>
    ${field('best', 'Amalan terbaik pekan ini', 'Mis. tidak pernah tertinggal shalat berjamaah')}
    ${field('improve', 'Yang perlu diperbaiki', 'Mis. tilawah sering kurang dari target')}
    ${field('next', 'Target pekan depan', 'Mis. tahajud minimal 3 malam')}
  </details>`;
}

// Identitas di atas isian harian: diisi sekali, tampil di kop lembar cetak dan ringkasan WhatsApp.
function profileFieldsMarkup(prefix = 'mt') {
  return `<div class="mutabaah-fields">${profileFields(ui.state).map((field) => `<label class="mutabaah-field"><span>${escapeHtml(field.label)}</span><input type="text" maxlength="80" autocomplete="${field.key === 'name' ? 'name' : 'off'}" data-mt-profile="${field.key}" data-focus-key="${prefix}-profile-${field.key}" value="${escapeHtml(ui.state.profile[field.key])}" placeholder="${escapeHtml(field.placeholder)}"></label>`).join('')}</div>`;
}

function profileCardMarkup() {
  const line = profileLine(ui.state);
  if (!line && ui.profileLater && !ui.editingProfile) return '';
  if (line && !ui.editingProfile) {
    return `<div class="mutabaah-identity"><span class="mutabaah-identity-icon">${icon('edit')}</span><span><small>Identitas di lembar cetak</small><strong>${escapeHtml(line)}</strong></span><button type="button" class="text-button" data-mt-profile-edit>Ubah</button></div>`;
  }
  return `<section class="mutabaah-identity-form" aria-labelledby="mt-identity-title">
    <div><strong id="mt-identity-title">Identitas</strong><small>Tidak wajib. Hanya tersimpan di HP ini, dan tampil di kop lembar cetak serta ringkasan yang dikirim ke ${escapeHtml(role().mentorLabel.toLowerCase())}.</small></div>
    ${profileFieldsMarkup('card')}
    <div class="mutabaah-identity-actions"><button type="button" class="primary-button" data-mt-profile-done>${icon('check')}Simpan</button>${line ? '' : '<button type="button" class="text-button" data-mt-profile-later>Nanti saja</button>'}</div>
  </section>`;
}

function dailyMarkup() {
  const now = today();
  const items = activeItems(ui.state);
  const score = dayScore(ui.state, ui.day, items);
  const run = streak(ui.state, now, items);
  const isToday = ui.day === now;
  const groups = groupedItems(ui.state);
  return `<div class="mutabaah-daybar">
      <button type="button" class="icon-button" data-mt-day-step="-1" data-focus-key="day-prev" aria-label="Hari sebelumnya">${icon('chevronLeft')}</button>
      <div class="mutabaah-daytitle" aria-live="polite"><strong>${isToday ? 'Hari ini' : escapeHtml(formatDayLong(ui.day).split(',')[0])}</strong><small>${escapeHtml(isToday ? formatDayLong(ui.day) : formatDayLong(ui.day).split(', ').slice(1).join(', '))}</small></div>
      <button type="button" class="icon-button" data-mt-day-step="1" data-focus-key="day-next" aria-label="Hari berikutnya" ${isToday ? 'disabled' : ''}>${icon('chevronRight')}</button>
    </div>
    ${weekStripMarkup()}
    ${profileCardMarkup()}
    <div class="almatsurat-progress mutabaah-progress${score.percent >= 100 ? ' is-complete' : ''}" role="status" aria-live="off">
      <div class="almatsurat-progress-text"><strong>${score.done} dari ${score.total} amalan mencapai target</strong><span>${score.percent}%</span></div>
      <div class="almatsurat-progress-bar"><i style="width:${score.percent}%"></i></div>
      <div class="almatsurat-progress-foot"><small>${icon('flame')}${run ? `${run} hari berturut-turut terisi` : 'Mulai catat hari ini'}</small>${isToday ? '' : '<button type="button" class="text-button" data-mt-today>Ke hari ini</button>'}</div>
    </div>
    ${groups.map((group, index) => `<section class="mutabaah-group" aria-labelledby="mt-group-${group.id}">
      <h3 id="mt-group-${group.id}"><span>${String.fromCharCode(65 + index)}</span>${escapeHtml(group.label)}</h3>
      <ul>${group.items.map((item) => {
        const value = valueOf(ui.state, ui.day, item.id);
        const target = targetText(item);
        return `<li class="mutabaah-row${(item.type === 'check' ? value : value >= item.target) ? ' done' : ''}">
          <div class="mutabaah-label"><strong>${escapeHtml(item.label)}</strong>${target ? `<small>${target}</small>` : ''}${hintMarkup(item, value)}</div>
          ${controlMarkup(item, value)}
        </li>`;
      }).join('')}</ul>
    </section>`).join('')}
    ${parafMarkup()}
    ${weekNotesMarkup()}`;
}

/* ---------- Rekap ---------- */

function rangeBounds() {
  const now = today();
  if (ui.range === 'pekan') return [weekStart(now), shiftDay(weekStart(now), 6)];
  if (ui.range === '30') return [shiftDay(now, -29), now];
  if (ui.range === 'custom') {
    const start = ui.start || shiftDay(now, -20);
    const end = ui.end && ui.end >= start ? ui.end : now;
    return [start, end];
  }
  return [shiftDay(now, -6), now];
}

function recapMarkup() {
  const now = today();
  const [start, end] = rangeBounds();
  const summary = summarize(ui.state, start, end, now);
  const tilawah = summary.perItem.find((item) => item.id === 'tilawah');
  const run = streak(ui.state, now);
  const chip = (value, label) => `<button type="button" class="almatsurat-choice ${ui.range === value ? 'active' : ''}" data-mt-range="${value}" aria-pressed="${ui.range === value}">${label}</button>`;
  const tile = (value, label) => `<div class="mutabaah-stat"><strong>${value}</strong><span>${label}</span></div>`;
  return `<div class="mutabaah-range">
      <div class="almatsurat-control-group" role="group" aria-label="Rentang rekap">${chip('pekan', 'Pekan ini')}${chip('7', '7 hari')}${chip('30', '30 hari')}${chip('custom', 'Atur tanggal')}</div>
      ${ui.range === 'custom' ? `<div class="mutabaah-dates"><label>Dari <input type="date" data-mt-start value="${start}" max="${now}"></label><label>Sampai <input type="date" data-mt-end value="${end}" min="${start}"></label></div>` : ''}
    </div>
    <p class="mutabaah-period">${escapeHtml(rangeLabel(start, end))} · ${summary.dayCount} hari${summary.days.length > summary.dayCount ? ` (${summary.days.length - summary.dayCount} hari belum tiba)` : ''}</p>
    <div class="mutabaah-stats">
      ${tile(`${summary.average}%`, 'Rata-rata ketercapaian')}
      ${tile(`${summary.filledDays}/${summary.dayCount}`, 'Hari terisi')}
      ${tile(tilawah ? `${tilawah.sum}` : '–', 'Halaman tilawah')}
      ${tile(run, 'Hari berturut-turut')}
    </div>
    <div class="mutabaah-bars" role="img" aria-label="Ketercapaian per hari">${summary.days.map((entry) => `<div class="mutabaah-bar${entry.future ? ' future' : ''}" title="${escapeHtml(formatDayShort(entry.day))}: ${entry.future ? 'belum tiba' : `${entry.percent}%`}"><span><i style="height:${entry.future ? 0 : Math.max(entry.filled ? 4 : 0, entry.percent)}%"></i></span><small>${Number(entry.day.slice(8))}</small></div>`).join('')}</div>
    <div class="mutabaah-table-wrap"><table class="mutabaah-table">
      <thead><tr><th scope="col">Amalan</th><th scope="col">Jumlah</th><th scope="col">Target tercapai</th></tr></thead>
      <tbody>${summary.perItem.map((item) => `<tr><th scope="row">${escapeHtml(item.label)}</th><td>${item.type === 'check' ? `${item.doneDays} hari` : `${item.sum} ${escapeHtml(item.unit)}`}</td><td><span class="mutabaah-meter" style="--p:${item.percent}"></span>${item.reached}/${summary.dayCount}</td></tr>`).join('')}
      ${ui.state.paraf.enabled ? `<tr><th scope="row">Paraf ${escapeHtml(ui.state.paraf.label.toLowerCase())}</th><td>${summary.paraf} hari</td><td></td></tr>` : ''}</tbody>
    </table></div>
    ${profileCardMarkup()}
    <div class="data-actions mutabaah-actions">
      <button type="button" class="data-action" data-mt-print>${icon('printer')}<span><strong>Cetak / simpan PDF</strong><small>Lembar mutabaah A4 untuk diserahkan</small></span></button>
      <button type="button" class="data-action" data-mt-share>${icon('share')}<span><strong>Bagikan ringkasan</strong><small>Kirim ke musyrif atau pembimbing</small></span></button>
    </div>
    <p class="mutabaah-small">Di HP, pilih <strong>Simpan sebagai PDF</strong> pada jendela cetak. Lembar cetak memuat paling banyak ${PRINT_MAX_DAYS} hari.</p>`;
}

/* ---------- Atur ---------- */

// Notifikasi jam 20.00: pilihan per perangkat (izin notifikasi juga per perangkat), tidak ikut cadangan.
function notifyOn() {
  try { return JSON.parse(localStorage.getItem(MUTABAAH_NOTIFY_KEY)) === true; } catch { return false; }
}

function notifyStatusText() {
  if (!('Notification' in window)) return 'Browser ini tidak mendukung notifikasi.';
  if (notifyOn() && Notification.permission !== 'granted') return 'Izin notifikasi belum aktif. Aktifkan izin di pengaturan browser.';
  return '';
}

function notifyToggleMarkup() {
  const supported = 'Notification' in window;
  return `<label class="mutabaah-toggle"><input type="checkbox" data-mt-notify ${notifyOn() && supported ? 'checked' : ''} ${supported ? '' : 'disabled'}><span>Notifikasi jam ${NOTIFY_HOUR}.00 bila belum diisi <small>Hanya muncul bila aplikasi masih terbuka atau berjalan di latar. Bila aplikasi ditutup, notifikasi muncul saat aplikasi dibuka lagi sesudah jam ${NOTIFY_HOUR}.00.</small></span></label>
      <p class="mutabaah-notify-status" role="status" aria-live="polite" data-mt-notify-status>${escapeHtml(notifyStatusText())}</p>`;
}

function saveNotify(on) {
  try {
    localStorage.setItem(MUTABAAH_NOTIFY_KEY, JSON.stringify(on));
  } catch {
    ui.ctx.showToast('Pilihan notifikasi tidak dapat disimpan di perangkat ini');
    return false;
  }
  ui.ctx.onChange?.();
  return true;
}

function toggleNotify(input) {
  const status = ui.root.querySelector('[data-mt-notify-status]');
  const fail = (message) => {
    input.checked = false;
    if (status) status.textContent = message;
  };
  if (!input.checked) {
    if (!saveNotify(false)) input.checked = true;
    else if (status) status.textContent = '';
    return;
  }
  if (!('Notification' in window)) {
    fail('Browser ini tidak mendukung notifikasi.');
    return;
  }
  const request = Notification.permission === 'default' ? Notification.requestPermission() : Promise.resolve(Notification.permission);
  request.then((permission) => {
    if (permission !== 'granted') {
      fail(permission === 'denied'
        ? 'Izin notifikasi ditolak. Ubah izin di pengaturan browser, lalu coba lagi.'
        : 'Izin notifikasi belum diberikan.');
      return;
    }
    if (!saveNotify(true)) { input.checked = false; return; }
    if (status) status.textContent = '';
    ui.ctx.showToast(`Notifikasi jam ${NOTIFY_HOUR}.00 aktif`);
  }).catch((error) => fail(`Permintaan izin notifikasi gagal: ${error.message}`));
}

function settingsMarkup() {
  const { paraf } = ui.state;
  const off = new Set(ui.state.off);
  const itemRow = (item) => {
    const enabled = !off.has(item.id);
    const target = item.type === 'check' ? '' : `<label class="mutabaah-target"><span class="sr-only">Target ${escapeHtml(item.label)}</span><input type="number" inputmode="numeric" min="1" max="${item.max ?? 999}" value="${targetOf(ui.state, item)}" data-mt-target="${item.id}" ${enabled ? '' : 'disabled'}><small>${escapeHtml(item.unit)}</small></label>`;
    return `<li class="mutabaah-setting-item"><label class="mutabaah-toggle"><input type="checkbox" data-mt-enable="${item.id}" ${enabled ? 'checked' : ''}><span>${escapeHtml(item.label)}${item.bonus ? ' <small>(tidak mengurangi nilai bila ditinggalkan)</small>' : ''}</span></label>${target}${item.custom ? `<button type="button" class="icon-button" data-mt-remove="${item.id}" aria-label="Hapus amalan ${escapeHtml(item.label)}">${icon('trash')}</button>` : ''}</li>`;
  };
  return `<section class="mutabaah-settings" aria-labelledby="mt-role-title">
      <h3 id="mt-role-title">Peran</h3>
      <div class="almatsurat-control-group" role="group" aria-label="Peran">${Object.entries(ROLES).map(([key, value]) => `<button type="button" class="almatsurat-choice ${ui.state.role === key ? 'active' : ''}" data-mt-role="${key}" aria-pressed="${ui.state.role === key}">${value.label}</button>`).join('')}</div>
      <p class="mutabaah-small">Mengganti peran menyetel ulang amalan bawaan dan paraf sesuai peran itu. Catatan harian tidak berubah.</p>
    </section>
    <section class="mutabaah-settings" aria-labelledby="mt-id-title">
      <h3 id="mt-id-title">Identitas untuk lembar cetak</h3>
      <p class="mutabaah-small">Tidak wajib. Tampil di kop lembar cetak dan ringkasan WhatsApp, hanya tersimpan di HP ini.</p>
      ${profileFieldsMarkup('atur')}
    </section>
    <section class="mutabaah-settings" aria-labelledby="mt-paraf-title">
      <h3 id="mt-paraf-title">Paraf harian</h3>
      <label class="mutabaah-toggle"><input type="checkbox" data-mt-paraf-enable ${paraf.enabled ? 'checked' : ''}><span>Minta paraf setiap hari <small>Pemaraf memeriksa isian di HP yang sama lalu menulis namanya</small></span></label>
      <label class="mutabaah-field" ${paraf.enabled ? '' : 'hidden'}><span>Sebutan pemaraf</span><input type="text" maxlength="40" data-mt-paraf-label value="${escapeHtml(paraf.label)}" placeholder="Orang tua / wali"></label>
    </section>
    <section class="mutabaah-settings" aria-labelledby="mt-remind-title">
      <h3 id="mt-remind-title">Pengingat</h3>
      <label class="mutabaah-toggle"><input type="checkbox" data-mt-remind ${ui.state.remind ? 'checked' : ''}><span>Ingatkan bila hari ini belum diisi <small>Kartu pengingat di beranda, dan tanda di ikon aplikasi bila aplikasi sudah dipasang di layar utama.</small></span></label>
      ${ui.state.remind ? notifyToggleMarkup() : ''}
    </section>
    <section class="mutabaah-settings" aria-labelledby="mt-items-title">
      <h3 id="mt-items-title">Amalan yang dicatat</h3>
      ${GROUPS.map((group) => {
        const items = [...ITEMS, ...ui.state.custom].filter((item) => item.group === group.id);
        return items.length ? `<h4>${escapeHtml(group.label)}</h4><ul class="mutabaah-setting-list">${items.map(itemRow).join('')}</ul>` : '';
      }).join('')}
      <form class="mutabaah-add" data-mt-add>
        <h4>Tambah amalan sendiri</h4>
        <label class="mutabaah-field"><span>Nama amalan</span><input type="text" name="label" maxlength="60" required placeholder="Mis. Membaca Al-Kahfi, mengajar halaqah"></label>
        <div class="mutabaah-add-row">
          <label class="mutabaah-field"><span>Jenis</span><select name="type">${CUSTOM_TYPES.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></label>
          <label class="mutabaah-field" data-mt-add-number hidden><span>Satuan</span><input type="text" name="unit" maxlength="16" placeholder="kali"></label>
          <label class="mutabaah-field" data-mt-add-number hidden><span>Target</span><input type="number" name="target" min="1" max="999" value="1" inputmode="numeric"></label>
        </div>
        <button type="submit" class="primary-button">${icon('plus')}Tambah</button>
      </form>
    </section>
    <section class="mutabaah-settings">
      <button type="button" class="text-button danger" data-mt-clear>${icon('trash')}Hapus semua catatan mutabaah</button>
    </section>`;
}

/* ---------- Gambar & interaksi ---------- */

function draw() {
  if (!ui.root?.isConnected) return;
  const focusKey = document.activeElement?.dataset?.focusKey;
  const tab = (value, iconName, label) => `<button type="button" class="almatsurat-choice ${ui.view === value ? 'active' : ''}" data-mt-view="${value}" aria-pressed="${ui.view === value}">${icon(iconName)}${label}</button>`;
  const body = !ui.state.role ? welcomeMarkup() : ui.view === 'rekap' ? recapMarkup() : ui.view === 'atur' ? settingsMarkup() : dailyMarkup();
  ui.root.innerHTML = `${ui.state.role ? `<div class="almatsurat-controls mutabaah-views"><div class="almatsurat-control-group" role="group" aria-label="Bagian mutabaah">${tab('isi', 'checklist', 'Isi harian')}${tab('rekap', 'layers', 'Rekap')}${tab('atur', 'sliders', 'Atur')}</div></div>` : ''}${body}`;
  if (focusKey) ui.root.querySelector(`[data-focus-key="${focusKey}"]`)?.focus({ preventScroll: true });
}

function changeValue(id, value) {
  persist(setValue(ui.state, ui.day, id, value));
}

function chooseRole(key) {
  const previous = ui.state;
  const first = !previous.role;
  persist(applyRole(ui.state, key));
  if (first) {
    ui.view = 'isi';
    draw();
    ui.ctx.showToast(`Susunan ${ROLES[key].label.toLowerCase()} siap dipakai`);
  } else if (previous.role !== key) {
    ui.ctx.showToast(`Amalan disesuaikan untuk ${ROLES[key].label}`, { label: 'Batalkan', run: () => persist(previous) });
  }
}

async function shareSummary() {
  const [start, end] = rangeBounds();
  const message = shareText(ui.state, summarize(ui.state, start, end, today()));
  try {
    if (navigator.share) {
      await navigator.share({ text: message });
      return;
    }
  } catch (error) {
    if (error?.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(message);
    ui.ctx.showToast('Ringkasan disalin. Tempel di WhatsApp.');
  } catch {
    ui.ctx.showToast('Ringkasan tidak dapat dibagikan dari perangkat ini');
  }
}

function printSheetMarkup(start, end) {
  const now = today();
  const state = ui.state;
  const current = role();
  const days = daysBetween(start, end);
  const groups = groupedItems(state);
  const items = groups.flatMap((group) => group.items);
  const cell = (item, day) => {
    if (day > now) return '';
    const value = valueOf(state, day, item.id);
    if (!value) return '';
    return item.type === 'check' ? '✓' : String(value);
  };
  const total = (item) => days.filter((day) => day <= now).reduce((sum, day) => sum + (item.type === 'check' ? (valueOf(state, day, item.id) ? 1 : 0) : valueOf(state, day, item.id)), 0);
  const months = [];
  for (const day of days) {
    const label = new Date(`${day}T12:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }).toUpperCase();
    if (months.at(-1)?.label === label) months.at(-1).span += 1; else months.push({ label, span: 1 });
  }
  let number = 0;
  const rows = groups.map((group, index) => `<tr class="g"><td>${String.fromCharCode(65 + index)}</td><td colspan="${days.length + 2}">${escapeHtml(group.label.toUpperCase())}</td></tr>${group.items.map((item) => {
    number += 1;
    const unit = item.type === 'check' ? '✓' : item.unit;
    return `<tr><td>${number}</td><td class="k">${escapeHtml(item.label)} <small>(${escapeHtml(unit)})</small></td>${days.map((day) => `<td class="${weekdayShort(day) === 'Jum' ? 'fri' : ''}">${cell(item, day)}</td>`).join('')}<td class="sum">${total(item)}</td></tr>`;
  }).join('')}`).join('');
  const parafRow = state.paraf.enabled ? `<tr class="paraf"><td></td><td class="k">Paraf ${escapeHtml(state.paraf.label)}</td>${days.map((day) => { const p = state.days[day]?.p; return `<td title="${p ? escapeHtml(p.by) : ''}">${p ? '✓' : ''}</td>`; }).join('')}<td class="sum">${days.filter((day) => state.days[day]?.p).length}</td></tr>` : '';
  const percentRow = `<tr class="pct"><td></td><td class="k">Ketercapaian (%)</td>${days.map((day) => `<td>${day > now ? '' : dayScore(state, day).filled ? dayScore(state, day).percent : ''}</td>`).join('')}<td class="sum">${summarize(state, start, end, now).average}</td></tr>`;
  const weeks = [...new Set(days.map(weekStart))].map((week) => ({ week, notes: state.weeks[week] })).filter(({ notes }) => notes);
  const blank = '………………………………';
  const id = (label, value) => `<span><b>${escapeHtml(label)}</b>: ${value ? escapeHtml(value) : blank}</span>`;
  const sign = (label, name = '') => `<div><span>${escapeHtml(label)}</span><i></i><span>(${name ? escapeHtml(name) : blank})</span></div>`;
  return `<div id="mutabaah-print" class="mutabaah-print" aria-hidden="true">
    <header><div><strong>${escapeHtml(state.profile.institution || 'Alsyams Qur’an')}</strong><small>Mutabaah Yaumiyah</small></div><div class="quote"><p lang="ar" dir="rtl">${HADITH_AR}</p><small>${HADITH_ID}</small></div></header>
    <h1>MUTABAAH YAUMIYAH${state.role === 'santri' ? ' SANTRI' : state.role === 'asatidz' ? ' ASATIDZ' : ''}</h1>
    <p class="ids">${id(current.nameLabel, state.profile.name)}${id(current.groupLabel, state.profile.group)}${state.profile.institution ? id(current.institutionLabel, state.profile.institution) : ''}${id(current.mentorLabel, state.profile.mentor)}${id('Periode', `${formatDayShort(start)} – ${formatDayShort(end)} ${end.slice(0, 4)}`)}</p>
    <table class="sheet">
      <thead>
        <tr><th rowspan="3">No</th><th rowspan="3" class="k">Kegiatan</th>${months.map((month) => `<th colspan="${month.span}">${month.label}</th>`).join('')}<th rowspan="3">Jumlah</th></tr>
        <tr>${days.map((day) => `<th class="${weekdayShort(day) === 'Jum' ? 'fri' : ''}">${Number(day.slice(8))}</th>`).join('')}</tr>
        <tr>${days.map((day) => `<th class="d ${weekdayShort(day) === 'Jum' ? 'fri' : ''}">${weekdayShort(day)}</th>`).join('')}</tr>
      </thead>
      <tbody>${rows}${parafRow}${percentRow}</tbody>
    </table>
    ${weeks.length ? `<table class="notes"><thead><tr><th>Pekan</th><th>Amalan terbaik</th><th>Yang perlu diperbaiki</th><th>Target pekan depan</th></tr></thead><tbody>${weeks.map(({ week, notes }) => `<tr><td>${escapeHtml(rangeLabel(week, shiftDay(week, 6)))}</td><td>${escapeHtml(notes.best)}</td><td>${escapeHtml(notes.improve)}</td><td>${escapeHtml(notes.next)}</td></tr>`).join('')}</tbody></table>` : ''}
    <div class="signs">${state.paraf.enabled ? sign(`Mengetahui, ${state.paraf.label}`, state.paraf.signer) : ''}${sign(`Diperiksa, ${current.mentorLabel}`, state.profile.mentor)}${sign(current.nameLabel.replace('Nama ', '').replace(/^Nama$/, 'Yang mencatat'), state.profile.name)}</div>
    <footer>Dicatat dengan Alsyams Qur’an (${items.length} amalan). Dicetak ${escapeHtml(formatDayLong(now))}.</footer>
  </div>`;
}

function printSheet() {
  let [start, end] = rangeBounds();
  const count = daysBetween(start, end).length;
  if (count > PRINT_MAX_DAYS) {
    start = shiftDay(end, -(PRINT_MAX_DAYS - 1));
    ui.ctx.showToast(`Lembar cetak memuat ${PRINT_MAX_DAYS} hari terakhir dari rentang ini`);
  }
  document.querySelector('#mutabaah-print')?.remove();
  document.body.insertAdjacentHTML('beforeend', printSheetMarkup(start, end));
  document.documentElement.classList.add('printing-mutabaah');
  const cleanup = () => {
    document.documentElement.classList.remove('printing-mutabaah');
    document.querySelector('#mutabaah-print')?.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  // Beri waktu huruf Arab dimuat sebelum jendela cetak dibuka.
  (document.fonts?.ready ?? Promise.resolve()).then(() => setTimeout(() => {
    try { window.print(); } catch { ui.ctx.showToast('Jendela cetak tidak dapat dibuka di perangkat ini'); cleanup(); }
  }, 60));
}

function clearAll() {
  const previous = ui.state;
  persist(defaultState());
  ui.view = 'isi';
  draw();
  ui.ctx.showToast('Catatan mutabaah dihapus', { label: 'Batalkan', run: () => { persist(previous); } });
}

function bind(root) {
  root.addEventListener('click', (event) => {
    const target = event.target.closest('button, a');
    if (!target || !root.contains(target)) return;
    const data = target.dataset;
    if (data.mtRole) chooseRole(data.mtRole);
    else if (data.mtView) { ui.view = data.mtView; draw(); }
    else if (data.mtDay) { ui.day = data.mtDay; draw(); }
    else if (data.mtDayStep) {
      const next = shiftDay(ui.day, Number(data.mtDayStep));
      if (next <= today()) { ui.day = next; draw(); }
    } else if ('mtToday' in data) { ui.day = today(); draw(); }
    else if (data.mtToggle) changeValue(data.mtToggle, valueOf(ui.state, ui.day, data.mtToggle) ? 0 : 1);
    else if (data.mtStep) changeValue(data.mtStep, valueOf(ui.state, ui.day, data.mtStep) + Number(data.delta));
    else if (data.mtUse) changeValue(data.mtUse, Number(data.value));
    else if ('mtParaf' in data) {
      const name = root.querySelector('[data-mt-signer]')?.value.trim() ?? '';
      if (!name) {
        ui.ctx.showToast(`Tulis nama ${ui.state.paraf.label.toLowerCase()} dulu`);
        root.querySelector('[data-mt-signer]')?.focus();
        return;
      }
      persist(setParaf(ui.state, ui.day, name));
      ui.ctx.showToast(`Diparaf oleh ${name}`);
    } else if ('mtUnparaf' in data) {
      const previous = ui.state;
      persist(clearParaf(ui.state, ui.day));
      ui.ctx.showToast('Paraf dibatalkan', { label: 'Urungkan', run: () => persist(previous) });
    } else if (data.mtRange) { ui.range = data.mtRange; draw(); }
    else if ('mtPrint' in data) printSheet();
    else if ('mtShare' in data) shareSummary();
    else if (data.mtRemove) {
      const previous = ui.state;
      const item = itemById(ui.state, data.mtRemove);
      persist(removeCustomItem(ui.state, data.mtRemove));
      ui.ctx.showToast(`“${item?.label ?? 'Amalan'}” dihapus`, { label: 'Batalkan', run: () => persist(previous) });
    } else if ('mtClear' in data) clearAll();
    else if ('mtProfileLater' in data) { ui.profileLater = true; ui.editingProfile = false; draw(); }
    else if ('mtProfileEdit' in data) { ui.editingProfile = true; draw(); ui.root.querySelector('[data-mt-profile="name"]')?.focus(); }
    else if ('mtProfileDone' in data) {
      ui.editingProfile = false;
      clearTimeout(ui.saveTimer);
      persist(ui.state);
      if (profileLine(ui.state)) ui.ctx.showToast('Identitas disimpan');
    }
  });

  root.addEventListener('change', (event) => {
    const input = event.target;
    const data = input.dataset;
    if (data.mtInput) changeValue(data.mtInput, input.value);
    else if (data.mtEnable) persist(setItemEnabled(ui.state, data.mtEnable, input.checked));
    else if (data.mtTarget) persist(setTarget(ui.state, data.mtTarget, input.value));
    else if ('mtParafEnable' in data) persist({ ...ui.state, paraf: { ...ui.state.paraf, enabled: input.checked } });
    else if ('mtRemind' in data) persist({ ...ui.state, remind: input.checked });
    else if ('mtNotify' in data) toggleNotify(input);
    else if ('mtStart' in data) { ui.start = input.value; draw(); }
    else if ('mtEnd' in data) { ui.end = input.value; draw(); }
    else if (input.name === 'type' && input.closest('[data-mt-add]')) {
      input.closest('form').querySelectorAll('[data-mt-add-number]').forEach((field) => { field.hidden = input.value !== 'number'; });
    }
  });

  root.addEventListener('input', (event) => {
    const input = event.target;
    const data = input.dataset;
    if (data.mtProfile && input.closest('.mutabaah-identity-form')) ui.editingProfile = true;
    if (data.mtProfile) persistQuietly({ ...ui.state, profile: { ...ui.state.profile, [data.mtProfile]: input.value.slice(0, 80) } });
    else if (data.mtWeek) persistQuietly(setWeekNote(ui.state, ui.day, data.mtWeek, input.value));
    else if ('mtParafLabel' in data) persistQuietly({ ...ui.state, paraf: { ...ui.state.paraf, label: input.value.trim() || role().parafLabel } });
    else if ('mtSigner' in data) persistQuietly({ ...ui.state, paraf: { ...ui.state.paraf, signer: input.value.slice(0, 40) } });
  });

  root.addEventListener('submit', (event) => {
    const form = event.target.closest('[data-mt-add]');
    if (!form) return;
    event.preventDefault();
    const fields = new FormData(form);
    const before = ui.state.custom.length;
    const next = addCustomItem(ui.state, {
      label: String(fields.get('label') ?? ''), type: String(fields.get('type') ?? 'check'), unit: String(fields.get('unit') ?? ''), target: Number(fields.get('target') ?? 1),
    });
    if (next.custom.length === before) {
      ui.ctx.showToast('Amalan tambahan sudah mencapai batas 12');
      return;
    }
    persist(next);
    ui.ctx.showToast('Amalan ditambahkan');
  });
}

// Dipanggil setiap tab Mutabaah dibuka. root digambar ulang setiap beranda dirender.
export function mountMutabaah(root, ctx) {
  if (!root) return;
  document.documentElement.classList.remove('printing-mutabaah');
  document.querySelector('#mutabaah-print')?.remove();
  ui.ctx = ctx;
  ui.state = loadState();
  if (ui.day > today()) ui.day = today();
  if (ui.root !== root) {
    ui.root = root;
    ui.day = today();
    bind(root);
  }
  draw();
}

// Data berubah di tempat lain (mis. dipulihkan dari cadangan): baca ulang.
export function reloadMutabaah() {
  ui.state = normalizeState(readJson(MUTABAAH_KEY, null));
  draw();
}
