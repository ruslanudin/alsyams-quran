// Halaman "Sumber & data" dan "Kebijakan privasi" (dibuka dari Pengaturan → Tentang aplikasi).
// Dimuat hanya saat dibuka, agar tidak menambah berat tampilan pertama.
import { DATA_SOURCES, LICENSE_CHECKED, STORAGE_LABELS } from './data-sources.js';
import manifest from './data-manifest.json';

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

const DATA_CACHE = 'nurquran-data-v1';
const formatDate = (iso) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${iso}T00:00:00`));
const formatMb = (bytes) => `${(bytes / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 })} MB`;

// Menghitung data Al-Qur'an yang sudah tersimpan di perangkat (cache data aplikasi).
export async function collectDataStatus() {
  const status = { surah: 0, tafsir: 0, juz: 0, search: 0, available: 'caches' in window };
  if (!status.available) return status;
  try {
    const keys = await (await caches.open(DATA_CACHE)).keys();
    const juz = new Set();
    for (const request of keys) {
      const url = request.url.split('?')[0];
      if (/equran\.id\/api\/v2\/surat\/\d+$/.test(url)) status.surah += 1;
      else if (/equran\.id\/api\/v2\/tafsir\/\d+$/.test(url)) status.tafsir += 1;
      else if (/alquran\.cloud\/v1\/juz\/(\d+)\//.test(url)) juz.add(url.match(/juz\/(\d+)/)[1]);
      else if (/\/data\/search-(id|ar)\.json$/.test(url)) status.search += 1;
    }
    status.juz = juz.size;
  } catch {
    status.available = false;
  }
  return status;
}

function statusMarkup({ appVersion, status, audioBytes }) {
  const rows = status.available
    ? [
      ['Surah tersimpan untuk offline', `${status.surah} dari 114`],
      ['Tafsir Tahlili tersimpan', `${status.tafsir} surah`],
      ['Juz tersimpan', `${status.juz} dari 30`],
      ['Indeks pencarian ayat', status.search ? `tersimpan (${status.search} dari 2)` : 'belum diunduh'],
      ['Audio yang diunduh', audioBytes ? formatMb(audioBytes) : 'belum ada'],
    ]
    : [['Penyimpanan offline', 'tidak tersedia di browser ini']];
  return `<section class="sheet-section info-status"><h3>Status data di perangkat ini</h3>
    <dl class="info-list">
      <div><dt>Versi aplikasi</dt><dd>${escapeHtml(appVersion)}</dd></div>
      <div><dt>Versi data bawaan</dt><dd><code>${escapeHtml(manifest.version)}</code></dd></div>
      ${rows.map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}
    </dl>
    <p class="sheet-note">Setiap data Al-Qur’an dari internet diperiksa lebih dulu: jumlah dan urutan ayat harus sesuai susunan mushaf (114 surah, 6.236 ayat, 30 juz) dan teksnya tidak boleh kosong. Data yang gagal diperiksa tidak ditampilkan dan tidak menimpa salinan yang sudah tersimpan.</p>
    <details class="info-details"><summary>Data yang ikut di dalam aplikasi</summary>
      <ul class="info-files">${manifest.files.map((file) => `<li><span>${escapeHtml(file.label)}</span><code title="SHA-256 ${file.sha256}">${file.sha256.slice(0, 12)}</code></li>`).join('')}</ul>
      <p class="sheet-note">Kode di samping adalah sidik jari isi data. Bila isinya berubah, kodenya ikut berubah, sehingga perubahan teks tidak bisa terjadi diam-diam.</p>
    </details>
  </section>`;
}

function sourcesMarkup() {
  const groups = [...new Set(DATA_SOURCES.map((source) => source.group))];
  return `<section class="sheet-section"><h3>Sumber &amp; lisensi</h3>
    <p class="sheet-note">Diperiksa ${formatDate(LICENSE_CHECKED)}. “Perlu konfirmasi” berarti syarat pakai tertulis belum ditemukan atau membatasi; pengelola aplikasi sedang meminta kejelasan kepada pemiliknya.</p>
    ${groups.map((group) => `<h4 class="info-group">${escapeHtml(group)}</h4>
      <ul class="info-sources">${DATA_SOURCES.filter((source) => source.group === group).map((source) => `<li>
        <div class="info-source-head"><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener">${escapeHtml(source.name)}</a>
          <span class="info-chip ${source.license.status === 'jelas' ? 'ok' : 'pending'}">${source.license.status === 'jelas' ? 'Lisensi jelas' : 'Perlu konfirmasi'}</span></div>
        <p>${escapeHtml(source.provides)}</p>
        <small>${escapeHtml(STORAGE_LABELS[source.storage])} · ${escapeHtml(source.license.text)}</small>
      </li>`).join('')}</ul>`).join('')}
    <p class="sheet-note">Warna tajwid adalah bantuan belajar, bukan pengganti bimbingan guru. Menemukan kesalahan teks atau terjemahan? Hubungi kontak di bagian Tentang aplikasi.</p>
  </section>`;
}

export const PRIVACY_UPDATED = '2026-12-12';

function privacyMarkup() {
  return `<section class="sheet-section info-privacy">
    <p class="sheet-note">Berlaku sejak ${formatDate(PRIVACY_UPDATED)}.</p>
    <h3>Ringkasnya</h3>
    <ul>
      <li>Tanpa akun, tanpa iklan, tanpa analytics atau pelacak.</li>
      <li>Penanda, progres, hafalan, catatan, dan pengaturan hanya tersimpan di perangkat ini. Pengembang tidak punya server yang menerima data Anda.</li>
      <li>Semua data bisa dicadangkan ke satu file atau dihapus sekaligus di Pengaturan → Data &amp; privasi.</li>
    </ul>
    <h3>Yang disimpan di perangkat</h3>
    <ul>
      <li>Pengaturan tampilan dan audio.</li>
      <li>Penanda bacaan terakhir, posisi baca, dan progres tilawah.</li>
      <li>Ayat tersimpan, koleksi, dan catatan.</li>
      <li>Hafalan Asmaul Husna dan Arba’in, serta hitungan dan riwayat Al-Ma’tsurat.</li>
      <li>Catatan mutabaah yaumiyah: isian amalan harian, paraf, muhasabah pekanan, dan identitas untuk lembar cetak.</li>
      <li>Lokasi untuk jadwal shalat (koordinat dan nama daerah) serta status pengingat.</li>
      <li>Salinan data Al-Qur’an, tafsir, indeks pencarian, dan audio yang diunduh, agar bisa dibuka offline.</li>
    </ul>
    <h3>Layanan luar yang dihubungi</h3>
    <p>Saat Anda membuka bacaan, aplikasi mengambil data dari layanan berikut. Seperti setiap kunjungan web, layanan itu menerima alamat IP dan jenis browser Anda; aplikasi tidak mengirim data pribadi apa pun kepada mereka.</p>
    <ul>
      <li>EQuran.id: teks, terjemahan, tafsir, dan audio qari.</li>
      <li>AlQuran Cloud: bacaan per juz, terjemahan Inggris, dan indeks pencarian.</li>
      <li>Quran Foundation (Quran.com, QuranCDN): aplikasi ini memakai API Quran Foundation untuk tata letak mushaf, teks Madinah, data tajwid, dan audio sinkron.</li>
      <li>Quran API gading.dev: Tafsir Wajiz, bila Anda memilihnya.</li>
      <li>EveryAyah: audio bimbingan anak, bila Anda memilih qari itu.</li>
      <li>Penyedia hosting aplikasi ini, yang mencatat log akses standar (alamat IP dan waktu kunjungan).</li>
    </ul>
    <h3>Lokasi</h3>
    <p>Lokasi perangkat hanya dipakai bila Anda mengizinkannya, dan jadwal shalat dihitung di perangkat. Koordinat baru dikirim ke luar, yaitu ke OpenStreetMap Nominatim, saat Anda menekan “Cari nama daerah”. “Hapus lokasi” menghapus koordinat dan menghentikan deteksi otomatis.</p>
    <h3>Notifikasi</h3>
    <p>Pengingat shalat dan notifikasi mutabaah jam 20.00 adalah notifikasi lokal dari perangkat, hanya berjalan saat aplikasi terbuka, dan tidak melewati server mana pun.</p>
    <h3>Menghapus data</h3>
    <p>Pengaturan → Data &amp; privasi → “Hapus semua data” menghapus semua data di atas dari perangkat ini, termasuk audio yang diunduh. Menghapus data situs di pengaturan browser juga menghapusnya.</p>
    <h3>Pertanyaan</h3>
    <p>Hubungi pengelola lewat kontak di bagian Tentang aplikasi.</p>
  </section>`;
}

export function infoSheetMarkup(kind, context) {
  const isPrivacy = kind === 'privacy';
  const title = isPrivacy ? 'Kebijakan privasi' : 'Sumber & data';
  return `<dialog id="info-sheet" class="sheet info-sheet" aria-labelledby="info-sheet-title">
    <div class="sheet-head"><div><span class="eyebrow">TENTANG APLIKASI</span><h2 id="info-sheet-title">${escapeHtml(title)}</h2></div><button type="button" class="icon-button" data-info-close aria-label="Tutup">${context.closeIcon}</button></div>
    <div class="info-tabs" role="group" aria-label="Pilih halaman">
      <button type="button" class="info-tab${isPrivacy ? '' : ' active'}" data-info-open="sources" aria-pressed="${!isPrivacy}">Sumber &amp; data</button>
      <button type="button" class="info-tab${isPrivacy ? ' active' : ''}" data-info-open="privacy" aria-pressed="${isPrivacy}">Privasi</button>
    </div>
    ${isPrivacy ? privacyMarkup() : `${statusMarkup(context)}${sourcesMarkup()}`}
  </dialog>`;
}
