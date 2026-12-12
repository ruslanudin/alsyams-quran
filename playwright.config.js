import { defineConfig, devices } from '@playwright/test';

// Tes ujung-ke-ujung di browser sungguhan, terhadap hasil build (npm run build + preview),
// karena service worker dan mode offline hanya berlaku di versi build.
const PORT = 4173;
// Di komputer Windows dipakai Microsoft Edge yang sudah terpasang (mesinnya sama dengan Chrome),
// jadi tidak perlu mengunduh browser. Di CI dipakai Chromium bawaan Playwright.
// Pilih browser lain: PW_CHANNEL=chrome npm run test:e2e
const channel = process.env.PW_CHANNEL ?? (process.env.CI || process.platform !== 'win32' ? undefined : 'msedge');

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
    // Mesin Safari (WebKit) dengan tampilan iPhone. Aktif di CI, atau di komputer sendiri dengan
    // PW_WEBKIT=1 setelah `npx playwright install webkit`. Bukan pengganti uji di iPhone sungguhan.
    ...(process.env.CI || process.env.PW_WEBKIT ? [{ name: 'iphone', use: { ...devices['iPhone 14'] } }] : []),
  ],
  webServer: {
    command: `npm run build && npx vite preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
