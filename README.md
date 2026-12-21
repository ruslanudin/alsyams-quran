# Alsyams Qur'an

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25506679.svg)](https://doi.org/10.5281/zenodo.25506679)

**Al-Qur'an digital Pesantren Peradaban** — aplikasi web (PWA) untuk membaca, mendengarkan, menghafal, dan mengamalkan Al-Qur'an setiap hari. Bisa dipasang di layar utama HP dan dibuka offline.

- **Situs:** [alquran.pesantrenperadaban.my.id](https://alquran.pesantrenperadaban.my.id) (cadangan: [alsyams-quran.vercel.app](https://alsyams-quran.vercel.app))
- **Pengembang:** Muhamad Ruslanudin · © 2026 alsyamsDev Production
- **Untuk:** santri, asatidz, dan masyarakat umum
- **Arsip & kutipan:** [doi.org/10.5281/zenodo.25506679](https://doi.org/10.5281/zenodo.25506679) (Zenodo, DOI untuk semua versi; tiap rilis GitHub otomatis diarsipkan sebagai versi baru). Format kutipan ada di [CITATION.cff](CITATION.cff) dan tombol "Cite this repository" di GitHub.

Isinya: 114 surah dengan teks Arab (Mushaf Standar Indonesia dan Mushaf Madinah), transliterasi, terjemahan Indonesia dan Inggris (Pickthall), tafsir Kemenag, warna tajwid dasar, audio banyak qari, mode hafalan, jadwal shalat, Al-Ma’tsurat, Asmaul Husna, Arba’in Nawawi, dan Mutabaah Yaumiyah. Tanpa akun, tanpa iklan, tanpa pelacak: semua catatan pengguna hanya tersimpan di perangkatnya sendiri.

## Fitur

- Baca per surah atau per juz, mode Baca dan Mushaf, warna tajwid dasar, transliterasi, terjemahan Indonesia/Inggris, dan tafsir.
- Mode Mushaf berbentuk halaman Al-Qur'an cetak (Mushaf Madinah 604 halaman, 15 baris, data baris dari QuranCDN): dua halaman berdampingan di layar lebar, satu halaman yang bisa digeser di HP, judul surah berbingkai, nomor halaman dan juz.
- Pemutar audio yang menempel di bawah layar, dengan banyak pilihan qari, termasuk Al-Minshawi bersama anak-anak dan Mishari dengan sorotan kata.
- Mode hafalan: ulangi tiap ayat (1–10×), ulangi rentang ayat, atur kecepatan audio (0,75–1,5×), dan sembunyikan teks Arab (ketuk untuk mengintip).
- Bagikan ayat sebagai gambar (1080×1350) untuk WhatsApp atau Instagram.
- Penanda bacaan terakhir untuk surah dan juz, akses cepat ke surah yang sering dibaca, serta tema terang, gelap, sepia, atau mengikuti perangkat.
- Di HP, navigasi bawah (Beranda, Surah, Juz, Dzikir, Asma) memisahkan beranda dari daftar bacaan; di layar lebar semuanya tetap satu halaman dengan tab.
- Jadwal shalat mengikuti lokasi perangkat secara otomatis (GPS), dihitung lokal dengan kriteria Kemenag Indonesia; pengingat notifikasi berjalan selama aplikasi terbuka.
- Katalog Asmaul Husna berisi 99 nama dalam tulisan Arab, transliterasi, dan arti, dengan pencarian.
- Al-Ma’tsurat Sugra dan Kubra untuk dzikir pagi dan petang, dengan pilihan kombinasi tampilan Arab, latin, terjemahan Indonesia, dan Inggris serta penghitung bacaan yang tersimpan di perangkat.
- Bisa dipasang di layar utama (PWA) dan dibuka offline untuk bacaan yang sudah pernah dimuat.
- **Mutabaah Yaumiyah** (catatan amalan harian) untuk santri, asatidz, atau umum: shalat fardhu tepat waktu dan berjamaah, rawatib, tahajud, witir, dhuha, tilawah dan murajaah (halaman), dzikir pagi/petang, shaum sunnah, infak, adab di rumah, belajar, dan olahraga, ditambah amalan sendiri dengan target masing-masing. Ada paraf harian oleh orang tua/wali (opsional), muhasabah pekanan, rekap pekan/30 hari/tanggal bebas, lembar A4 untuk dicetak atau disimpan sebagai PDF, dan ringkasan yang bisa dikirim ke musyrif lewat WhatsApp. Isian tilawah dan dzikir bisa diambil dari bacaan dan Al-Ma’tsurat di aplikasi. Bila hari ini belum diisi, beranda menampilkan kartu pengingat dan ikon aplikasi yang terpasang diberi tanda (bisa dimatikan di Atur). Di Atur juga bisa dinyalakan notifikasi jam 20.00 bila hari ini belum diisi; seperti pengingat shalat, notifikasi ini hanya berjalan selama aplikasi terbuka atau masih berjalan di latar.
- Di HP yang belum memasang aplikasi, muncul ajakan pasang yang bisa ditutup (tidak muncul lagi selama 7 hari).

## Menjalankan

```sh
npm install
npm run dev
```

Build produksi: `npm run build`, lalu pratinjau dengan `npm run preview`.

## Pengujian

| Perintah | Isi |
| --- | --- |
| `npm test` | Tes unit (Vitest): pencarian, progres, ayat tersimpan, jadwal shalat, mushaf, cadangan data, audio offline, keutuhan data konten. Kurang dari 1 detik. |
| `npm run test:e2e` | Tes ujung-ke-ujung (Playwright) di browser sungguhan, tampilan desktop dan HP, terhadap hasil build. Jawaban API diputar ulang dari rekaman di `tests/e2e/har/`, jadi tidak butuh internet. Termasuk pemeriksaan aksesibilitas otomatis (axe-core, WCAG 2.2 AA: kontras, nama tombol, ukuran target sentuh) di tema terang, gelap, dan sepia, serta fokus keyboard. |
| `npm run test:offline` | Uji PWA: buka aplikasi sekali, matikan server, pastikan aplikasi tetap terbuka. |
| `npm run test:all` | Semua di atas. |
| `npm run test:e2e:record` | Rekam ulang jawaban API (butuh internet). Jalankan bila menambah tes atau API berubah. |

Uji di HP sungguhan (pemasangan, audio saat layar mati, notifikasi, offline di Safari) memakai daftar periksa [docs/UJI-PERANGKAT.md](docs/UJI-PERANGKAT.md).

Di Windows, tes memakai Microsoft Edge yang sudah terpasang. Di GitHub Actions ([.github/workflows/test.yml](.github/workflows/test.yml)) semua tes berjalan otomatis setiap kali kode di-push.

## Sumber data

Daftar lengkap sumber, cara penyimpanan, dan status lisensinya ada di [src/data-sources.js](src/data-sources.js) dan tampil di aplikasi (Pengaturan → Tentang aplikasi → Sumber & data). Sumber bertanda "perlu konfirmasi" belum punya syarat pakai tertulis yang jelas. Kebijakan privasi: [PRIVACY.md](PRIVACY.md).

**Pemeriksaan data.** Setiap jawaban API Al-Qur'an diperiksa sebelum dipakai dan disimpan ([src/validate.js](src/validate.js)): jumlah dan urutan ayat harus sesuai susunan mushaf (114 surah, 6.236 ayat, 30 juz, 604 halaman) dan teks tidak boleh kosong. Data yang gagal diperiksa tidak ditampilkan dan tidak menimpa salinan lama. Setiap permintaan dibatalkan bila tidak dijawab dalam 15 detik.

**Versi data bawaan.** Sidik jari (SHA-256) data yang ikut di aplikasi tercatat di [src/data-manifest.json](src/data-manifest.json) dan dicek oleh `npm test`. Bila data sengaja diperbarui, jalankan `npm run data:manifest` lalu periksa perubahannya sebelum commit. Sidik jari ini mendeteksi perubahan yang tidak disengaja; ini bukan verifikasi terhadap mushaf resmi.

- Teks Arab, transliterasi, terjemahan Indonesia, dan Tafsir Tahlili (lengkap) Kementerian Agama RI: [EQuran.id API v2](https://equran.id/apidev/v2)
- Arba’in Nawawi (42 hadis, tersimpan di dalam aplikasi): teks Arab dari dataset terbuka [hadith-api](https://github.com/fawazahmed0/hadith-api) edisi `ara-nawawi`; judul, terjemahan Indonesia, dan keterangan sumber disusun untuk aplikasi ini.
- Tafsir Wajiz (ringkas) Kementerian Agama RI, diambil saat pengguna memilihnya: [Quran API (gading.dev)](https://api.quran.gading.dev)
- Bacaan lengkap per juz dan terjemahan Indonesia/Inggris: [AlQuran Cloud API](https://alquran.cloud/api)
- Audio per ayat dan audio berurutan untuk satu juz dari qari yang tersedia: URL audio pada data [EQuran.id API v2](https://equran.id/apidev/v2), diputar secara streaming. Qari sinkron kata memakai audio Mishari per ayat dalam mode juz tanpa sorotan kata.
- Sinkron kata untuk Mishari Al-Afasy: rekaman surah dan timing kata dari Quran.com CDN; qari lain tetap memakai pemutar per ayat tanpa highlight kata.
- Audio suara anak-anak (Syaikh Al-Minshawi membaca, lalu anak-anak menirukan per ayat): [EveryAyah](https://everyayah.com/data/Minshawy_Teacher_128kbps/), diputar secara streaming.
- Terjemahan Inggris Pickthall: [AlQuran Cloud API](https://alquran.cloud/api)
- Tanggal Hijriah: hisab kriteria MABIMS yang dipakai Kemenag (tinggi hilal geosentrik ≥ 3°, elongasi ≥ 6,4° saat matahari terbenam di Aceh), dicocokkan dengan Kalender Hijriah Indonesia terbitan Kemenag, dihitung lokal dengan [Astronomy Engine](https://github.com/cosinekitty/astronomy). Bisa berbeda dari hasil sidang isbat bila hilal di ambang batas.
- Perhitungan waktu shalat lokal: [Adhan JS](https://github.com/batoulapps/adhan-js) dengan sudut Subuh 20°, Isya 18°, ihtiyat 2 menit, dan zona waktu lokasi.
- Nama desa/kecamatan dari koordinat: [OpenStreetMap Nominatim](https://nominatim.openstreetmap.org/), hanya dipanggil saat pengguna menekan tombol pencarian nama daerah; koordinat dan hasilnya disimpan lokal.
- Daftar Asmaul Husna (transliterasi dan arti): [Asmaul Husna API](https://github.com/haikelz/asmaul-husna-api); disalin ke `src/asmaul-husna-data.js` sehingga tidak perlu internet.
- Tulisan Arab Asmaul Husna dengan harakat: [dataset Alif Analytics](https://github.com/anno143/99-Names-of-Allah-Asma-ul-Husna-JSON-Dataset), berdasarkan [dataset asli](https://github.com/KabDeveloper/99-Names-Of-Allah).
- Susunan Al-Ma’tsurat Sugra/Kubra: karya Hasan al-Banna, dibandingkan dengan [Zad](https://zad-islamic.vercel.app/adhkar); catatan rujukan dan derajat sejumlah riwayat: [Zikir.my](https://zikir.my/doa/zikir_pagi_petang/al-mathurat-asal-kandungan-status-riwayat). Teks, latin, dan terjemahan Indonesia ayat dari EQuran.id API v2; terjemahan Inggris Al-Qur’an Pickthall dari AlQuran Cloud. Terjemahan Inggris doa non-Qur’an disusun untuk aplikasi.

Data surah, juz, dan tafsir yang sudah pernah dibuka langsung diambil dari penyimpanan perangkat (lebih cepat dan hemat kuota), lalu diperbarui di latar belakang. Halaman aplikasi selalu diambil dari internet terlebih dahulu sehingga pembaruan langsung sampai ke pengguna; salinan tersimpan hanya dipakai saat offline. Data yang sudah berhasil dibuka disimpan oleh service worker untuk akses offline. Ketersediaan offline bergantung pada cache browser dan izin distribusi dari penyedia data. Warna tajwid saat ini merupakan heuristik karakter dasar untuk pembelajaran dan tidak menggantikan pemeriksaan guru.

Jadwal shalat dihitung di perangkat dari lokasi GPS yang disetujui pengguna; lokasi dideteksi otomatis setiap halaman utama dibuka dan diperbarui bila perangkat berpindah sekitar 1 km atau lebih. Tombol “Hapus lokasi” menghentikan deteksi otomatis sampai pengguna menekan “Perbarui lokasi”. Koordinat disimpan di penyimpanan lokal browser. Koordinat baru dikirim ke OpenStreetMap Nominatim jika pengguna menekan tombol “Cari nama daerah”; nama wilayah yang diterima ikut disimpan lokal. Pengingat menggunakan notifikasi lokal dan hanya aktif selama halaman/aplikasi terbuka; pengingat tidak dijadwalkan ketika aplikasi ditutup.

## Hak cipta

© 2026 Muhamad Ruslanudin · alsyamsDev Production. Dibuat untuk Pesantren Peradaban. Teks Al-Qur'an, terjemahan, tafsir, audio, dan huruf milik masing-masing sumber yang tercantum di atas, dengan lisensinya sendiri.
