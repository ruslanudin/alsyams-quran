// Merekam ulang jawaban API Al-Qur'an untuk tes ujung-ke-ujung (butuh internet).
// Jalankan bila tes ditambah atau API berubah: npm run test:e2e:record
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const HAR_DIR = 'tests/e2e/har';

const result = spawnSync('npx', ['playwright', 'test', '--project=desktop', '--workers=1', ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, RECORD_HAR: '1' },
});

// Permintaan yang terputus saat halaman dimuat ulang tercatat dengan status -1 atau isi kosong. Saat diputar
// ulang Playwright memakai entri pertama yang cocok, jadi untuk setiap alamat hanya disimpan satu entri:
// yang berhasil dan isinya paling lengkap.
const bodyLength = (entry) => entry.response.content?.text?.length ?? 0;
for (const name of readdirSync(HAR_DIR).filter((file) => file.endsWith('.har'))) {
  const file = join(HAR_DIR, name);
  const har = JSON.parse(readFileSync(file, 'utf8'));
  const best = new Map();
  for (const entry of har.log.entries) {
    if (entry.response.status <= 0 || !bodyLength(entry)) continue;
    const key = `${entry.request.method} ${entry.request.url}`;
    if (!best.has(key) || bodyLength(entry) > bodyLength(best.get(key))) best.set(key, entry);
  }
  har.log.entries = [...best.values()];
  writeFileSync(file, JSON.stringify(har));
}

process.exit(result.status ?? 1);
