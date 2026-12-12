// Fixture bersama: jawaban API Al-Qur'an diputar ulang dari rekaman (HAR) agar tes cepat, stabil,
// dan tidak bergantung pada internet. Rekam ulang dengan: npm run test:e2e:record
import { test as base, expect } from '@playwright/test';

const API = /^https:\/\/(equran\.id|api\.alquran\.cloud|api\.quran\.gading\.dev|api\.qurancdn\.com)\//;
// Huruf Google, audio, peta, dan layanan lain tidak dibutuhkan tes: diblokir.
const BLOCKED = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|everyayah\.com|[a-z0-9.-]*openstreetmap\.org|verses\.quran\.com|download\.quranicaudio\.com|cdn\.islamic\.network)\//;
const RECORD = process.env.RECORD_HAR === '1';

function harName(testInfo) {
  return testInfo.titlePath.slice(1).join(' ').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);
}

export const test = base.extend({
  // Service worker dimatikan untuk tes biasa agar semua permintaan bisa dicegat. Tes offline menyalakannya.
  serviceWorkers: 'block',
  // Pencegatan jaringan Playwright membuat permintaan melewati service worker. Tes offline mematikannya
  // dan memakai internet sungguhan untuk kunjungan pertama.
  recordedApi: [true, { option: true }],
  context: async ({ context, recordedApi }, use, testInfo) => {
    if (!recordedApi) {
      await use(context);
      return;
    }
    await context.route(BLOCKED, (route) => route.abort());
    await context.routeFromHAR(`tests/e2e/har/${harName(testInfo)}.har`, {
      url: API,
      update: RECORD,
      updateContent: 'embed',
      notFound: RECORD ? 'fallback' : 'abort',
    });
    await use(context);
  },
  // Galat JavaScript di halaman membuat tes gagal.
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(errors, 'galat JavaScript di halaman').toEqual([]);
  },
});

export { expect };

// Menunggu aplikasi selesai menggambar halaman pertama.
export async function openApp(page, path = '/') {
  await page.goto(path);
  await expect(page.locator('#app > *').first()).toBeVisible();
}
