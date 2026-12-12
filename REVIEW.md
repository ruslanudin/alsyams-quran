# Review Aplikasi Alsyams Qur'an

Dokumen ini digunakan sebagai target perbaikan agar aplikasi mencapai kualitas **9.9/10**.

## Ringkasan

Alsyams Qur'an sudah memiliki fitur inti yang lengkap: baca surah dan juz, Mushaf, terjemahan, tafsir, tajwid, audio, mode hafalan, offline, dzikir, Asmaul Husna, jadwal shalat, progres tilawah, serta penyimpanan ayat.

**Status saat ini: 8.5–9.0/10**

Kekuatan utama:

- Build produksi berhasil.
- Tampilan mobile tidak mengalami horizontal overflow.
- Pembaca Al-Fatihah berhasil ditampilkan di desktop dan mobile.
- Tidak ditemukan error runtime pada smoke test awal.
- PWA dan mekanisme cache sudah dipikirkan dengan baik.
- Data penting disimpan lokal dan banyak fitur dapat digunakan offline.
- Pemisahan kode ke modul membantu pemeliharaan.

Area utama yang perlu ditingkatkan:

1. Jaminan akurasi dan integritas data.
2. Pengujian otomatis yang terukur.
3. PWA dan pemulihan cache yang andal.
4. Perilaku unduhan serta audio offline.
5. Performa bundel dan waktu buka pertama.
6. Aksesibilitas dan kompatibilitas lintas browser.
7. Kejelasan sumber, privasi, dan pemulihan data.

## Saran Utama untuk 9.9/10

### P0 — Akurasi dan integritas

#### Tambahkan verifikasi data Al-Qur'an

- Tambahkan checksum atau manifest versi untuk data teks, terjemahan, Mushaf, pencarian, dan data Asmaul Husna.
- Verifikasi jumlah surah = 114, jumlah ayat = 6.236, jumlah Juz = 30, dan susunan Mushaf = 604 halaman.
- Validasi rujukan surah/ayat agar tidak keluar dari batas.
- Tambahkan tes untuk kasus khusus: Al-Fatihah, Ayat Kursi, Surah An-Nas, surah 9 tanpa basmalah, dan perpindahan halaman Mushaf.

**Target verifikasi:**

- Tidak ada nomor ayat yang hilang atau duplikat.
- Tidak ada ayat yang salah ditempatkan pada Mushaf.
- Tidak ada basmalah yang muncul pada Surah At-Taubah.

#### Jadikan sumber data eksplisit

- Catat nama penerbit, versi dataset, tanggal pembaruan, dan kebijakan lisensi untuk setiap sumber.
- Jangan mengganti teks/cache lama diam-diam setelah pembaruan data.
- Tampilkan indikator status: data lokal, pembaruan tersedia, versi data, atau data gagal dimuat.

### P1 — Pengujian dan CI

#### Tambahkan unit test

Prioritas file:

- `src/search.js`: normalisasi Arab, pencarian Latin, parsing rujukan, dan pencocokan huruf bervariasi.
- `src/progress.js`: perhitungan ayat global, bobot halaman, target harian, streak, dan khatam.
- `src/saved.js`: koleksi, catatan, rename, hapus, dan data lokal rusak.
- `src/prayer-times.js`: lokasi valid, zona waktu, waktu shalat, dan koordinat invalid.
- `src/mushaf.js`: pemecahan kata, pemuatan halaman, pasangan halaman, dan baris kosong.

**Paket pengujian yang disarankan:**

```sh
npm install --save-dev vitest @vitest/coverage-v8
```

#### Tambahkan E2E test

Alur minimum:

1. Membuka beranda.
2. Membuka Surah Al-Fatihah.
3. Lompat ke ayat melalui URL.
4. Memilih Mushaf dan berpindah halaman.
5. Menyimpan ayat dan mengubah koleksi.
6. Mengubah ukuran teks dan tema.
7. Memutar, menjeda, mengulang, dan mengganti qari.
8. Mengunduh, melanjutkan, dan menghapus audio.
9. Membuka pencarian Arab dan Latin.
10. Membuka mode offline dan memverifikasi data yang sudah dimuat.

**Target:**

- Unit test untuk logika utama.
- E2E desktop dan mobile.
- Tidak ada error browser console pada seluruh alur.
- Tidak ada overflow horizontal pada viewport 320–1440 px.

#### Aktifkan CI

Tambahkan GitHub Actions atau platform CI yang menjalankan:

```sh
npm ci
npm run build
npm test
npm run test:e2e
```

Tambahkan pemeriksaan Lighthouse untuk performa, PWA, aksesibilitas, dan SEO.

### P1 — PWA dan offline

- Gunakan nama cache berdasarkan versi aplikasi dan versi data.
- Pisahkan cache shell, data, dan audio agar pembaruan tidak menghapus unduhan pengguna.
- Jangan menghapus cache data yang masih dipakai hanya karena versi aplikasi berubah.
- Tambahkan banner pembaruan saat service worker baru siap.
- Pastikan hanya satu pembaruan aktif dan berikan tombol **Perbarui sekarang**.
- Tambahkan mekanisme pemulihan cache yang dapat dijalankan pengguna.
- Tambahkan retry dengan backoff saat permintaan jaringan gagal.
- Hindari install-to-empty jika boot aplikasi gagal.

**Skenario PWA yang wajib lulus:**

- Online pertama kali, lalu offline.
- Offline saat membuka surah yang belum pernah dimuat.
- Pembaruan aplikasi saat cache lama masih ada.
- Hapus cache shell tetapi bukan cache audio.
- Refresh saat mode pesawat aktif.
- Pasang PWA di Chrome Android dan Safari.

### P1 — Audio dan unduhan offline

- Gunakan satu `AbortController` untuk semua worker unduhan.
- Batalkan unduhan lama saat pengguna mulai unduhan baru pada perangkat yang sama.
- Jangan menulis manifest sebelum semua metadata file berhasil divalidasi.
- Validasi status HTTP, tipe konten, dan ukuran minimum audio.
- Perbaiki manifest yang sebagian rusak atau tertinggal tanpa menghapus file lain.
- Tambahkan resume yang benar-benar dapat melanjutkan referensi gagal.
- Sediakan status `antri`, `mengunduh`, `ditunda`, `berhasil`, dan `gagal`.

**Tes wajib:**

- Koneksi putus di tengah unduhan.
- Pengguna menutup halaman saat unduhan berlangsung.
- Unduhan dibatalkan.
- Dua unduhan dipicu bersamaan.
- Storage quota penuh.
- Hapus satu ayat dan hapus seluruh koleksi audio.

### P2 — Performa

- Gunakan dynamic import untuk Mushaf, tafsir, jasad peristiwa media, dan modul visual yang jarang dipakai.
- Periksa apakah seluruh reader perlu re-render saat satu preferensi berubah.
- Hindari re-render katalog surah saat hanya audio atau tema berubah.
- Gunakan font preload atau `font-display: swap` yang dapat diprediksi.
- Batasi ukuran gambar dan aset yang tidak penting.
- Cache respons API yang valid tetapi jangan memperbarui setiap kali.
- Catat angka Web Vitals sebelum dan sesudah perubahan.

**Target performa awal:**

- Largest Contentful Paint < 2,5 detik pada jaringan 4G.
- Interaction to Next Paint < 200 ms pada perangkat menengah.
- Build JS awal lebih kecil dari bundle saat ini.
- Tidak ada request API ganda saat membuka satu surah.

### P2 — Aksesibilitas

- Audit tab order pada semua dialog.
- Pulihkan fokus ke kontrol pemicu setelah dialog ditutup.
- Tambahkan nama aksesibel pada semua tombol ikon.
- Pastikan status loading, playback, unduhan, dan kesalahan menggunakan `aria-live`.
- Pastikan kontras semua tema, termasuk sepia.
- Target sentuh minimum 44 × 44 px.
- Dukungan kontrol audio sepenuhnya dengan keyboard.
- Pastikan dialog dapat ditutup dengan Escape dan tidak menjebak fokus.
- Tambahkan heading yang konsisten pada pembaca, katalog, dan pengaturan.
- Uji pembaca layar untuk navigasi ayat dan Mushaf.

**Target:**

- Tidak ada kontrol penting yang hanya memiliki ikon.
- Tidak ada elemen interaktif yang tidak dapat dijangkau keyboard.
- Lighthouse Accessibility ≥ 95.

### P2 — Privasi dan pemulihan data

- Tambahkan halaman atau dialog ringkas berisi data yang disimpan: preferensi, lokasi, progres, audio, catatan, dan koleksi.
- Tambahkan eksport data JSON untuk progres, ayat tersimpan, dan pengaturan.
- Tambahkan import data dengan validasi dan konfirmasi.
- Tambahkan hapus seluruh data dalam satu langkah, dengan konfirmasi.
- Tangani localStorage yang penuh atau tidak dapat ditulis.
- Tambahkan validasi dan fallback untuk semua JSON yang dibaca dari localStorage.
- Sebutkan bahwa koordinat dan riwayat tidak memerlukan akun.

### P2 — Stabilitas browser

- Uji Chrome, Safari, Firefox, Samsung Internet, dan Edge pada versi populer.
- Uji iPhone Safari untuk audio, service worker, dan Cache Storage.
- Hindari asumsi bahwa `showModal()` atau Wake Lock tersedia.
- Berikan fallback untuk geolokasi, notifikasi, Clipboard, dan Nominatim.
- Tambahkan timeout untuk seluruh request jaringan yang dapat menggantung.

## Urutan Implementasi untuk Agent

### Tahap 1 — Keamanan kualitas

- Tambahkan Vitest.
- Tambahkan test untuk pencarian, progres, koleksi, Mushaf, dan jadwal shalat.
- Tambahkan CI build dan test.
- Tambahkan skrip test yang dapat dijalankan dari lokal.

**Kriteria selesai:**

- `npm test` berhasil.
- CI berhasil pada pull request.
- Tidak ada perubahan logika inti tanpa test.

### Tahap 2 — Integritas dan offline

- Buat manifest versi data.
- Perbaiki alur service worker.
- Tambahkan pemulihan cache.
- Perbaiki race pada unduhan audio.
- Tambahkan timeout dan retry pada request.

**Kriteria selesai:**

- Skenario PWA offline utama lulus.
- Pembaruan aplikasi tidak menghapus audio offline.
- Unduhan dapat dibatalkan dan dilanjutkan.

### Tahap 3 — Pengujian browser

- Tambahkan Playwright.
- Tambahkan test desktop dan mobile.
- Tambahkan test offline dan pembaruan PWA.
- Jalankan screenshot dan Lighthouse.

**Kriteria selesai:**

- Alur E2E inti berhasil.
- Tidak ada error runtime atau horizontal overflow.
- Lighthouse PWA dan Accessibility memenuhi target.

### Tahap 4 — Performa dan aksesibilitas

- Terapkan code splitting.
- Kurangi re-render.
- Audit keyboard.
- Perbaiki nama tombol dan live-region.
- Validasi kontras seluruh tema.

**Kriteria selesai:**

- Metric performa mencapai target.
- Audit aksesibilitas tidak memiliki masalah kritis.
- Semua kontrol dapat dipakai dengan keyboard.

### Tahap 5 — Kepercayaan pengguna

- Tambahkan sumber, versi data, dan status sinkronisasi.
- Tambahkan eksport/import/hapus data.
- Tambahkan kebijakan privasi dan status cache.
- Uji perangkat nyata.

**Kriteria selesai:**

- Pengguna dapat memahami sumber dan kondisi data.
- Pengguna tidak kehilangan posisi baca atau data lokal.
- Data dapat diekspor atau dihapus.

## Nilai Target

| Area | Target |
|---|---:|
| Akurasi data | 10/10 |
| Kebenaran fitur | 9.9/10 |
| Offline/PWA | 9.9/10 |
| Performa | 9.5/10 |
| Pengujian | 9.9/10 |
| Aksesibilitas | 9.8/10 |
| UI/UX | 9.7/10 |
| Privasi dan pemulihan data | 9.9/10 |

**Skor realistis setelah Tahap 1–3: 9.3–9.5/10**

**Skor 9.9/10 dapat dicapai bila:**

- Akurasi seluruh teks dan Mushaf terverifikasi.
- Unduhan serta cache memiliki pemulihan yang teruji.
- Semua alur inti teruji otomatis di CI.
- Tidak ada error P0/P1 pada browser populer.
- Lighthouse dan uji perangkat nyata lulus.
- Posisi baca, progres, koleksi, dan audio tidak hilang saat pembaruan atau gagal jaringan.
