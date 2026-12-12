// Menghitung sidik jari (SHA-256) data yang ikut dibundel di aplikasi, lalu menulisnya ke src/data-manifest.json.
// Tes (tests/data-manifest.test.js) gagal bila isi data berubah tanpa manifest ikut diperbarui, sehingga
// perubahan teks tidak pernah terjadi diam-diam.
//
// Setelah sengaja memperbarui data: npm run data:manifest, lalu periksa perubahannya sebelum commit.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

export const BUNDLED_DATA = [
  { path: 'public/data/search-id.json', label: 'Indeks pencarian: terjemahan Indonesia (6.236 ayat)' },
  { path: 'public/data/search-ar.json', label: 'Indeks pencarian: teks Arab tanpa harakat (6.236 ayat)' },
  { path: 'src/asmaul-husna-data.js', label: 'Asmaul Husna: nama Latin dan arti' },
  { path: 'src/asmaul-husna-arabic.js', label: 'Asmaul Husna: tulisan Arab berharakat' },
  { path: 'src/almatsurat-data.js', label: 'Al-Ma’tsurat Sugra dan Kubra' },
  { path: 'src/arbain-data.js', label: 'Arba’in Nawawi (42 hadis)' },
];

// Akhir baris disamakan (Windows menyimpan CRLF), agar sidik jari sama di semua komputer.
export function fingerprint(path) {
  const text = readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
  return createHash('sha256').update(text).digest('hex');
}

export function buildManifest() {
  const files = BUNDLED_DATA.map(({ path, label }) => ({ path, label, sha256: fingerprint(path) }));
  const version = createHash('sha256').update(files.map((file) => file.sha256).join('\n')).digest('hex').slice(0, 12);
  return { version, files };
}

if (process.argv[1]?.endsWith('data-manifest.mjs')) {
  const manifest = buildManifest();
  writeFileSync('src/data-manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Versi data ${manifest.version}`);
  for (const file of manifest.files) console.log(`  ${file.sha256.slice(0, 12)}  ${file.path}`);
}
