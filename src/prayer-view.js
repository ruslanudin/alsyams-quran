// Kartu jadwal shalat di beranda. Dimuat setelah tampilan pertama, bersama modul perhitungannya.
import { icon } from './icons.js';
import {
  escapeHtml, readJson,
} from './main.js';

export function setupPrayerTimes(section, {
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
