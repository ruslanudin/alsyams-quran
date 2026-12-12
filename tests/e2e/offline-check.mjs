// Uji offline sungguhan untuk PWA: buka aplikasi sekali, matikan server (seperti internet putus),
// lalu pastikan aplikasi tetap terbuka dari service worker.
//
// Dijalankan terpisah dari `playwright test`: pencegatan jaringan Playwright (route, setOffline) membuat
// permintaan melewati service worker, jadi tes ini memakai browser polos tanpa pencegatan dan benar-benar
// mematikan server. Jalankan: npm run test:offline
import { spawn } from 'node:child_process';
import { chromium, devices } from '@playwright/test';

const PORT = 4190;
// Alamat IPv4 eksplisit: "localhost" bisa mengarah ke IPv6 sementara server mendengar di IPv4.
const URL_BASE = `http://127.0.0.1:${PORT}`;
const channel = process.env.PW_CHANNEL ?? (process.env.CI || process.platform !== 'win32' ? undefined : 'msedge');

// Server siap saat mencetak alamatnya; mati saat prosesnya keluar.
function startServer() {
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  let exited = false;
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });
  child.on('exit', () => { exited = true; });
  return {
    ready: () => output.includes(`:${PORT}`),
    output: () => output,
    exited: () => exited,
    kill: () => child.kill(),
  };
}

async function waitFor(check, message, timeout = 15_000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { if (await check()) return; } catch { /* coba lagi */ }
    await new Promise((resolve) => { setTimeout(resolve, 200); });
  }
  throw new Error(message);
}

async function run(name, device) {
  const server = startServer();
  const browser = await chromium.launch({ channel });
  const { defaultBrowserType, ...options } = device; // eslint-disable-line no-unused-vars
  const context = await browser.newContext({ ...options, locale: 'id-ID', timezoneId: 'Asia/Jakarta', serviceWorkers: 'allow' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const count = (selector) => page.locator(selector).count();
  try {
    await waitFor(() => server.ready(), 'Server pratinjau tidak menyala');
    await page.goto(URL_BASE);
    await waitFor(async () => (await count('#surah-grid a.surah-card')) === 114, 'Daftar surah tidak tampil saat online');
    await waitFor(() => page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      const shell = (await caches.keys()).find((key) => key.startsWith('nurquran-shell-'));
      const requests = shell ? await (await caches.open(shell)).keys() : [];
      return Boolean(navigator.serviceWorker.controller)
        && requests.filter((request) => new URL(request.url).pathname.startsWith('/assets/')).length >= 2;
    }), 'Service worker tidak menyimpan file aplikasi');

    server.kill();
    await waitFor(() => server.exited(), 'Server tidak mati');

    await page.goto(`${URL_BASE}/?kategori=asmaulhusna`);
    await waitFor(async () => (await count('[data-asma-open]')) === 99, 'Asmaul Husna tidak terbuka saat offline');
    await page.goto(URL_BASE);
    await waitFor(async () => (await count('#surah-grid a.surah-card')) === 114, 'Daftar surah tidak terbuka saat offline');
    if (errors.length) throw new Error(`Galat JavaScript: ${errors.join('; ')}`);
    console.log(`  ok  [${name}] aplikasi tetap terbuka tanpa internet`);
    return true;
  } catch (error) {
    console.log(`  x   [${name}] ${error.message}`);
    await page.screenshot({ path: `test-results/offline-${name}.png` }).catch(() => {});
    return false;
  } finally {
    server.kill();
    await browser.close();
  }
}

const results = [];
results.push(await run('desktop', devices['Desktop Chrome']));
results.push(await run('mobile', devices['Pixel 7']));
const passed = results.filter(Boolean).length;
console.log(`\n  ${passed} passed, ${results.length - passed} failed (offline)`);
process.exit(passed === results.length ? 0 : 1);
