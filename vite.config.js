import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Mengisi BUILD_ID di dist/sw.js dengan sidik jari nama file hasil build. Nama file JS/CSS berubah
// setiap kodenya berubah, sehingga service worker baru terpasang dan cache tampilan lama dibersihkan.
function serviceWorkerBuildId() {
  let outDir = 'dist';
  let fileNames = [];
  return {
    name: 'service-worker-build-id',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      fileNames = Object.keys(bundle).sort();
    },
    closeBundle() {
      const file = resolve(outDir, 'sw.js');
      const buildId = createHash('sha256').update(fileNames.join('\n')).digest('hex').slice(0, 10);
      const source = readFileSync(file, 'utf8');
      if (!source.includes('__BUILD_ID__')) throw new Error('sw.js tidak memuat __BUILD_ID__');
      if (!source.includes('/*__BUILD_ASSETS__*/')) throw new Error('sw.js tidak memuat /*__BUILD_ASSETS__*/');
      // Semua file /assets ikut disimpan saat pemasangan, termasuk potongan kode yang baru dimuat
      // saat halamannya dibuka (Arbain, Al-Ma'tsurat, jadwal salat), agar tetap bisa dibuka offline.
      const assets = fileNames.filter((name) => name.startsWith('assets/')).map((name) => JSON.stringify(`/${name}`));
      writeFileSync(file, source.replace('__BUILD_ID__', buildId).replace('/*__BUILD_ASSETS__*/', assets.join(', ')));
    },
  };
}

export default defineConfig({
  plugins: [serviceWorkerBuildId()],
});
