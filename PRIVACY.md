# Kebijakan Privasi Alsyams Qur'an

Berlaku sejak 12 Desember 2026. Versi yang sama ada di aplikasi: Pengaturan → Tentang aplikasi → Kebijakan privasi.

## Ringkasnya

- Tanpa akun, tanpa iklan, tanpa analytics atau pelacak.
- Penanda, progres, hafalan, catatan, mutabaah, dan pengaturan hanya tersimpan di perangkat pengguna. Pengembang tidak punya server yang menerima data pengguna.
- Semua data bisa dicadangkan ke satu file atau dihapus sekaligus di Pengaturan → Data & privasi.

## Yang disimpan di perangkat

Disimpan di penyimpanan lokal browser (localStorage dan Cache Storage):

- Pengaturan tampilan dan audio.
- Penanda bacaan terakhir, posisi baca, dan progres tilawah.
- Ayat tersimpan, koleksi, dan catatan.
- Hafalan Asmaul Husna dan Arba'in, serta hitungan dan riwayat Al-Ma'tsurat.
- Catatan mutabaah yaumiyah: isian amalan harian, paraf, muhasabah pekanan, dan identitas (nama, kelas, pembimbing, lembaga) yang diisi pengguna untuk lembar cetak. Ringkasan baru keluar dari perangkat bila pengguna sendiri menekan Bagikan atau Cetak.
- Lokasi untuk jadwal shalat (koordinat dan nama daerah) serta status pengingat.
- Salinan data Al-Qur'an, tafsir, indeks pencarian, dan audio yang diunduh, agar bisa dibuka offline.

## Layanan luar yang dihubungi

Saat pengguna membuka bacaan, aplikasi mengambil data dari layanan berikut. Seperti setiap kunjungan web, layanan itu menerima alamat IP dan jenis browser pengguna; aplikasi tidak mengirim data pribadi apa pun kepada mereka.

- [EQuran.id](https://equran.id/apidev/v2): teks, terjemahan, tafsir, dan audio qari.
- [AlQuran Cloud](https://alquran.cloud): bacaan per juz, terjemahan Inggris, dan indeks pencarian.
- [Quran Foundation](https://api-docs.quran.foundation/legal/developer-terms/) (Quran.com, QuranCDN): aplikasi ini memakai API Quran Foundation untuk tata letak mushaf, teks Madinah, data tajwid, dan audio sinkron.
- [Quran API gading.dev](https://github.com/gadingnst/quran-api): Tafsir Wajiz, bila dipilih.
- [EveryAyah](https://everyayah.com): audio bimbingan anak, bila qari itu dipilih.
- Penyedia hosting aplikasi ini, yang mencatat log akses standar (alamat IP dan waktu kunjungan).

## Lokasi

Lokasi perangkat hanya dipakai bila pengguna mengizinkannya, dan jadwal shalat dihitung di perangkat. Koordinat baru dikirim ke luar, yaitu ke [OpenStreetMap Nominatim](https://operations.osmfoundation.org/policies/nominatim/), saat pengguna menekan "Cari nama daerah". "Hapus lokasi" menghapus koordinat dan menghentikan deteksi otomatis.

## Notifikasi

Pengingat shalat dan notifikasi mutabaah jam 20.00 adalah notifikasi lokal dari perangkat, hanya berjalan saat aplikasi terbuka, dan tidak melewati server mana pun.

## Menghapus data

Pengaturan → Data & privasi → "Hapus semua data" menghapus semua data di atas dari perangkat, termasuk audio yang diunduh dan salinan teks untuk offline. Menghapus data situs di pengaturan browser juga menghapusnya.

## Pertanyaan

Hubungi pengelola lewat kontak di Pengaturan → Tentang aplikasi.
