// Catatan sumber data, huruf, dan pustaka yang dipakai aplikasi: siapa penerbitnya, untuk apa, bagaimana
// disimpan, dan lisensinya. Ditampilkan di "Sumber & data" (Pengaturan → Tentang aplikasi).
//
// license.status:
//   'jelas'            lisensi atau syarat pakai tertulis sudah diperiksa dan sesuai pemakaian aplikasi
//   'perlu-konfirmasi' syarat tertulis tidak ditemukan atau membatasi; perlu izin/penjelasan dari pemiliknya
// Diperiksa 12 Desember 2026. Periksa ulang bila sumber berubah.
//
// storage:
//   'bawaan'  ikut di dalam aplikasi (versinya tercatat di src/data-manifest.json)
//   'cache'   diambil dari internet saat pertama dibuka, lalu disimpan di perangkat untuk offline
//   'stream'  diputar langsung dari internet (kecuali audio yang sengaja diunduh pengguna)
//   'kode'    pustaka program, ikut di dalam aplikasi
export const LICENSE_CHECKED = '2026-12-12';

export const DATA_SOURCES = [
  {
    id: 'equran',
    group: 'Al-Qur’an',
    name: 'EQuran.id API v2',
    url: 'https://equran.id/apidev/v2',
    provides: 'Teks Arab (Rasm Usmani Indonesia), transliterasi Latin, terjemahan Indonesia dan Tafsir Tahlili Kementerian Agama RI, alamat audio qari.',
    storage: 'cache',
    license: {
      status: 'perlu-konfirmasi',
      text: 'Syarat pakai tertulis tidak ditemukan di situsnya. Terjemahan dan tafsir milik Kementerian Agama RI.',
    },
  },
  {
    id: 'alquran-cloud',
    group: 'Al-Qur’an',
    name: 'AlQuran Cloud (Islamic Network)',
    url: 'https://alquran.cloud/terms-and-conditions',
    provides: 'Bacaan per juz, terjemahan Inggris Pickthall, dan sumber indeks pencarian ayat (Indonesia dan Arab).',
    storage: 'cache',
    license: {
      status: 'jelas',
      text: 'Teks Arab boleh disimpan dan ditampilkan untuk keperluan non-komersial asalkan tidak diubah. Terjemahan tetap milik penerbitnya masing-masing.',
    },
  },
  {
    id: 'quran-foundation',
    group: 'Al-Qur’an',
    name: 'Quran Foundation (Quran.com, QuranCDN)',
    url: 'https://api-docs.quran.foundation/legal/developer-terms/',
    provides: 'Tata letak mushaf 604 halaman, teks Mushaf Madinah, data hukum tajwid per huruf, audio dan waktu kata untuk qari sinkron, nama Arab surah.',
    storage: 'cache',
    license: {
      status: 'perlu-konfirmasi',
      text: 'Developer Terms: izin pakai API yang dapat dicabut, isi hanya ditampilkan di dalam aplikasi, dan kebijakan privasi aplikasi wajib menyebut pemakaian API Quran Foundation. Aplikasi masih memakai alamat api.qurancdn.com; Quran Foundation menyediakan panduan pindah ke Content API.',
    },
  },
  {
    id: 'gading',
    group: 'Al-Qur’an',
    name: 'Quran API (gading.dev)',
    url: 'https://github.com/gadingnst/quran-api',
    provides: 'Tafsir Wajiz (ringkas) Kementerian Agama RI, diambil saat pengguna memilihnya.',
    storage: 'cache',
    license: {
      status: 'perlu-konfirmasi',
      text: 'Kode berlisensi MIT; layanan api.quran.gading.dev punya syarat pakai sendiri. Isi tafsir milik Kementerian Agama RI.',
    },
  },
  {
    id: 'everyayah',
    group: 'Audio',
    name: 'EveryAyah',
    url: 'https://everyayah.com/data/Minshawy_Teacher_128kbps/',
    provides: 'Audio bimbingan anak: Syaikh Al-Minshawi membaca, lalu anak-anak menirukan per ayat.',
    storage: 'stream',
    license: {
      status: 'perlu-konfirmasi',
      text: 'Syarat pakai tertulis tidak ditemukan. Hak rekaman ada pada qari atau ahli warisnya.',
    },
  },
  {
    id: 'hadith-api',
    group: 'Hadis & dzikir',
    name: 'hadith-api (fawazahmed0)',
    url: 'https://github.com/fawazahmed0/hadith-api',
    provides: 'Teks Arab 42 hadis Arba’in Nawawi (edisi ara-nawawi). Judul, terjemahan Indonesia, dan keterangan sumber disusun untuk aplikasi ini.',
    storage: 'bawaan',
    license: { status: 'jelas', text: 'The Unlicense (domain publik).' },
  },
  {
    id: 'almatsurat',
    group: 'Hadis & dzikir',
    name: 'Al-Ma’tsurat Sugra dan Kubra',
    url: 'https://zikir.my/doa/zikir_pagi_petang/al-mathurat-asal-kandungan-status-riwayat',
    provides: 'Susunan wirid karya Hasan al-Banna, dibandingkan dengan Zad; catatan rujukan dan derajat riwayat dari Zikir.my. Ayat dari EQuran.id; terjemahan Inggris doa disusun untuk aplikasi.',
    storage: 'bawaan',
    license: {
      status: 'perlu-konfirmasi',
      text: 'Susunan wirid adalah karya klasik; catatan rujukan Zikir.my dipakai sebagai acuan, syarat kutipnya belum dikonfirmasi.',
    },
  },
  {
    id: 'asmaul-husna-api',
    group: 'Hadis & dzikir',
    name: 'Asmaul Husna API (haikelz)',
    url: 'https://github.com/haikelz/asmaul-husna-api',
    provides: 'Transliterasi dan arti 99 Asmaul Husna.',
    storage: 'bawaan',
    license: { status: 'perlu-konfirmasi', text: 'Repositori tidak mencantumkan lisensi.' },
  },
  {
    id: 'asmaul-husna-arabic',
    group: 'Hadis & dzikir',
    name: 'Dataset 99 Names of Allah (Alif Analytics, dari KabDeveloper)',
    url: 'https://github.com/anno143/99-Names-of-Allah-Asma-ul-Husna-JSON-Dataset',
    provides: 'Tulisan Arab Asmaul Husna berharakat.',
    storage: 'bawaan',
    license: { status: 'perlu-konfirmasi', text: 'Lisensi dataset belum ditemukan.' },
  },
  {
    id: 'font-lpmq',
    group: 'Huruf',
    name: 'LPMQ Isep Misbah',
    url: 'https://lajnah.kemenag.go.id/',
    provides: 'Huruf Al-Qur’an Mushaf Standar Indonesia (Lajnah Pentashihan Mushaf Al-Qur’an, Kemenag RI).',
    storage: 'bawaan',
    license: { status: 'perlu-konfirmasi', text: 'Syarat pakai tertulis tidak ditemukan.' },
  },
  {
    id: 'font-kfgqpc',
    group: 'Huruf',
    name: 'KFGQPC Uthmanic Script Hafs',
    url: 'https://fonts.qurancomplex.gov.sa/',
    provides: 'Huruf Mushaf Madinah (Kompleks Percetakan Al-Qur’an Raja Fahd).',
    storage: 'bawaan',
    license: {
      status: 'perlu-konfirmasi',
      text: 'Dibagikan gratis, hak cipta Kompleks Raja Fahd; teks lisensinya melarang memperbanyak atau mengubah tanpa izin tertulis. Berkas di aplikasi berformat WOFF2.',
    },
  },
  {
    id: 'font-surah-names',
    group: 'Huruf',
    name: 'Kaligrafi nama surah (Quran.com)',
    url: 'https://quran.com/',
    provides: 'Huruf kaligrafi nama surah di sampul surah.',
    storage: 'bawaan',
    license: { status: 'perlu-konfirmasi', text: 'Mengikuti ketentuan Quran Foundation; izin pemakaian huruf ini belum dikonfirmasi.' },
  },
  {
    id: 'font-ui',
    group: 'Huruf',
    name: 'DM Sans, Manrope, Amiri Quran',
    url: 'https://openfontlicense.org/',
    provides: 'Huruf tampilan aplikasi dan teks Arab umum.',
    storage: 'bawaan',
    license: { status: 'jelas', text: 'SIL Open Font License 1.1 (lihat /fonts/OFL.txt).' },
  },
  {
    id: 'adhan',
    group: 'Perhitungan',
    name: 'Adhan JS',
    url: 'https://github.com/batoulapps/adhan-js',
    provides: 'Perhitungan waktu shalat di perangkat (Subuh 20°, Isya 18°, ihtiyat 2 menit).',
    storage: 'kode',
    license: { status: 'jelas', text: 'MIT.' },
  },
  {
    id: 'tz-lookup',
    group: 'Perhitungan',
    name: 'tz-lookup',
    url: 'https://github.com/darkskyapp/tz-lookup',
    provides: 'Zona waktu dari koordinat, di perangkat.',
    storage: 'kode',
    license: { status: 'jelas', text: 'CC0 1.0 (domain publik).' },
  },
  {
    id: 'astronomy-engine',
    group: 'Perhitungan',
    name: 'Astronomy Engine',
    url: 'https://github.com/cosinekitty/astronomy',
    provides: 'Hisab tanggal Hijriah kriteria MABIMS di perangkat.',
    storage: 'kode',
    license: { status: 'jelas', text: 'MIT.' },
  },
  {
    id: 'tajweed-highlight',
    group: 'Perhitungan',
    name: 'tajweed-highlight',
    url: 'https://www.npmjs.com/package/tajweed-highlight',
    provides: 'Pewarna tajwid cadangan bila data tajwid Quran.com belum tersedia.',
    storage: 'kode',
    license: { status: 'jelas', text: 'MIT.' },
  },
  {
    id: 'nominatim',
    group: 'Lokasi',
    name: 'OpenStreetMap Nominatim',
    url: 'https://operations.osmfoundation.org/policies/nominatim/',
    provides: 'Nama desa/kecamatan dari koordinat, hanya saat pengguna menekan “Cari nama daerah”.',
    storage: 'cache',
    license: { status: 'jelas', text: 'Data © OpenStreetMap contributors, lisensi ODbL; dipakai sesuai kebijakan penggunaan Nominatim (bukan permintaan massal).' },
  },
];

export const STORAGE_LABELS = {
  bawaan: 'Ikut di aplikasi',
  cache: 'Disimpan saat dibuka',
  stream: 'Diputar dari internet',
  kode: 'Pustaka program',
};
