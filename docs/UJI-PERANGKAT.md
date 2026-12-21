# Daftar Periksa Uji di Perangkat Asli

Tes otomatis berjalan di Chrome/Edge (desktop dan tampilan HP) dan di mesin Safari (WebKit) pada CI. Hal-hal di bawah hanya bisa dipastikan di HP sungguhan: pemasangan aplikasi, audio saat layar mati, notifikasi, dan penyimpanan offline di Safari.

**Cara pakai:** buka situs aplikasi di setiap perangkat, kerjakan langkah berurutan, lalu isi kolom hasil dengan ✅ (sesuai), ❌ (tidak sesuai), atau – (tidak bisa dicoba). Untuk setiap ❌, kirim tangkapan layar beserta nomor langkahnya lewat kontak di Pengaturan → Tentang aplikasi.

Catat dulu identitas perangkat:

| | Android + Chrome | iPhone + Safari | Android + Samsung Internet |
|---|---|---|---|
| Merek/tipe HP | | | |
| Versi Android/iOS | | | |
| Versi browser | | | |
| Tanggal uji | | | |

## A. Membuka dan memasang

| No | Langkah | Yang diharapkan | Chrome | Safari | Samsung |
|---|---|---|---|---|---|
| A1 | Buka situs aplikasi | Beranda tampil kurang dari ±5 detik di 4G, tanpa pesan galat | | | |
| A2 | Pasang aplikasi: Chrome/Samsung lewat tombol Pasang atau menu ⋮ → Instal; Safari lewat Bagikan → Tambah ke Layar Utama | Ikon Alsyams Qur'an muncul di layar utama | | | |
| A3 | Buka dari ikon | Terbuka layar penuh tanpa bilah alamat | | | |

## B. Membaca

| No | Langkah | Yang diharapkan | Chrome | Safari | Samsung |
|---|---|---|---|---|---|
| B1 | Buka Al-Fatihah, lalu Al-Baqarah | Semua ayat tampil; Al-Baqarah bisa digulir sampai ayat 286 | | | |
| B2 | Cari "2:255" di beranda, pilih hasilnya | Langsung terbuka di Ayat Kursi | | | |
| B3 | Buka At-Taubah | Tidak ada basmalah di awal surah | | | |
| B4 | Ganti ke mode Mushaf, geser halaman | Halaman berpindah dengan geser; teks tidak terpotong | | | |
| B5 | Ubah tema (terang, gelap, sepia) dan ukuran huruf | Teks tetap terbaca jelas di semua tema | | | |
| B6 | Tandai satu ayat sebagai bacaan terakhir, tutup aplikasi, buka lagi | "Lanjutkan" mengarah ke ayat itu | | | |

## C. Audio

| No | Langkah | Yang diharapkan | Chrome | Safari | Samsung |
|---|---|---|---|---|---|
| C1 | Putar audio satu ayat | Audio berbunyi dan ayatnya disorot | | | |
| C2 | Biarkan berlanjut, lalu matikan layar | Audio tetap berjalan ke ayat berikutnya | | | |
| C3 | Ganti qari dan kecepatan | Berlaku pada ayat berikutnya | | | |
| C4 | Unduh audio satu surah pendek (Alat → Audio offline) | Unduhan selesai; ukurannya tampil | | | |

## D. Offline

| No | Langkah | Yang diharapkan | Chrome | Safari | Samsung |
|---|---|---|---|---|---|
| D1 | Buka beberapa surah dan tab Arbain saat online, lalu nyalakan mode pesawat | — | | | |
| D2 | Tutup aplikasi sepenuhnya, buka lagi dalam mode pesawat | Beranda tetap terbuka | | | |
| D3 | Buka surah yang tadi dibuka | Teks tampil | | | |
| D4 | Buka surah yang belum pernah dibuka | Pesan jelas bahwa surah belum tersimpan, bukan layar kosong | | | |
| D5 | Putar audio yang tadi diunduh | Audio berbunyi tanpa internet | | | |
| D6 | Buka tab Asmaul Husna, Al-Ma'tsurat, dan Arbain | Ketiganya terbuka | | | |

## E. Jadwal shalat dan pengingat

| No | Langkah | Yang diharapkan | Chrome | Safari | Samsung |
|---|---|---|---|---|---|
| E1 | Izinkan lokasi | Jadwal tampil; waktunya cocok dengan jadwal masjid setempat (selisih ±2 menit wajar) | | | |
| E2 | Tekan "Cari nama daerah" | Nama desa/kecamatan tampil | | | |
| E3 | Aktifkan pengingat dan izinkan notifikasi | Notifikasi muncul saat waktu shalat, selama aplikasi terbuka | | | |
| E4 | Hapus lokasi | Jadwal hilang; deteksi otomatis berhenti | | | |
| E5 | Mutabaah → Atur → nyalakan "Notifikasi jam 20.00", izinkan notifikasi; jangan isi mutabaah hari ini dan biarkan aplikasi tetap terbuka/di latar sampai 20.00 | Notifikasi "Mutabaah hari ini belum diisi" muncul sekali; menekannya membuka tab Mutabaah | | | |
| E6 | Tutup aplikasi sebelum 20.00, buka lagi sesudah 20.00 (mutabaah belum diisi) | Notifikasi muncul sekali saat dibuka; tidak muncul lagi hari itu | | | |

## F. Data dan privasi

| No | Langkah | Yang diharapkan | Chrome | Safari | Samsung |
|---|---|---|---|---|---|
| F1 | Pengaturan → Data & privasi → Cadangkan | File cadangan tersimpan atau bisa dibagikan | | | |
| F2 | Hapus semua data, lalu Pulihkan dari file tadi | Penanda, hafalan, dan catatan kembali | | | |
| F3 | Pengaturan → Tentang aplikasi → Sumber & data | Status data (surah tersimpan, audio) sesuai yang sudah dibuka | | | |
| F4 | Buka Kebijakan privasi | Halaman terbaca jelas | | | |

## G. Pembaruan aplikasi

| No | Langkah | Yang diharapkan | Chrome | Safari | Samsung |
|---|---|---|---|---|---|
| G1 | Setelah versi baru diunggah ke hosting, buka aplikasi yang sudah terpasang | Muncul pesan "Versi baru tersedia" dengan tombol Perbarui | | | |
| G2 | Tekan Perbarui | Aplikasi memuat ulang; audio dan penanda yang sudah ada tetap ada | | | |

## Catatan khusus Safari (iPhone)

- Safari dapat menghapus data situs yang tidak dibuka selama beberapa minggu. Aplikasi yang dipasang ke Layar Utama lebih jarang terkena, tetapi cadangan tetap dianjurkan.
- Notifikasi web di iPhone hanya berjalan bila aplikasi dipasang ke Layar Utama (iOS 16.4 ke atas).
