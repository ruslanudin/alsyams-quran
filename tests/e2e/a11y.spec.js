// Pemeriksaan aksesibilitas otomatis (axe-core) untuk halaman utama di ketiga tema, termasuk kontras
// warna, nama tombol, dan ukuran target sentuh (WCAG 2.2 AA), ditambah pemeriksaan fokus keyboard.
import AxeBuilder from '@axe-core/playwright';
import { test, expect, openApp } from './fixtures.js';

const PAGES = [
  { name: 'beranda', path: '/', ready: '#surah-grid:not([aria-busy]) .surah-card' },
  { name: 'pembaca surah', path: '/?nomor=112', ready: '.verse[data-ayah="4"]' },
  { name: 'Asmaul Husna', path: '/?kategori=asmaulhusna', ready: '#asma-grid .asma-card' },
  { name: "Al-Ma'tsurat", path: '/?kategori=almatsurat&waktu=pagi', ready: '#almatsurat-list:not([aria-busy]) .dhikr-counter' },
  { name: 'Arbain', path: '/?kategori=arbain', ready: '#arbain-list .arbain-card' },
];

function describeViolations(violations) {
  return violations.map((violation) => `${violation.id} (${violation.impact}): ${violation.help}\n${violation.nodes
    .slice(0, 5).map((node) => `   - ${node.target.join(' ')}: ${node.failureSummary?.split('\n').slice(1, 2).join(' ').trim()}`).join('\n')}`).join('\n');
}

for (const theme of ['light', 'dark', 'sepia']) {
  test(`aksesibilitas tema ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => {
      const settings = JSON.parse(localStorage.getItem('nurquran-settings') || '{}');
      localStorage.setItem('nurquran-settings', JSON.stringify({ ...settings, theme: value }));
    }, theme);
    for (const target of PAGES) {
      await openApp(page, target.path);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator(target.ready).first()).toBeAttached();
      // Animasi masuk selesai dulu agar warna yang diperiksa adalah warna akhirnya.
      await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => {}))));
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations, `${target.name} (${theme}):\n${describeViolations(violations)}`).toEqual([]);
    }
  });
}

for (const theme of ['light', 'dark', 'sepia']) {
  test(`aksesibilitas halaman sumber dan privasi, tema ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('nurquran-settings', JSON.stringify({ theme: value }));
    }, theme);
    await openApp(page);
    await page.locator('#settings-button').click();
    await page.locator('#settings-dialog [data-info-open="sources"]').click();
    for (const kind of ['sources', 'privacy']) {
      await page.locator(`#info-sheet [data-info-open="${kind}"]`).click();
      await expect(page.locator(`#info-sheet [data-info-open="${kind}"]`)).toHaveAttribute('aria-pressed', 'true');
      const { violations } = await new AxeBuilder({ page })
        .include('#info-sheet')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations, `${kind} (${theme}):\n${describeViolations(violations)}`).toEqual([]);
    }
  });
}

test('fokus keyboard selalu terlihat di beranda', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari secara bawaan tidak memindahkan fokus ke tautan dengan tombol Tab');
  await openApp(page, '/');
  await expect(page.locator('#surah-grid .surah-card').first()).toBeAttached();
  const problems = [];
  for (let step = 0; step < 25; step += 1) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const element = document.activeElement;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return {
        label: `${element.tagName.toLowerCase()}${element.className ? `.${String(element.className).split(' ')[0]}` : ''} "${(element.getAttribute('aria-label') || element.textContent || '').trim().slice(0, 30)}"`,
        indicator: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0,
        visible: rect.width > 0 && rect.height > 0,
      };
    });
    if (info && (!info.indicator || !info.visible)) problems.push(info.label);
  }
  expect(problems, 'elemen tanpa tanda fokus yang terlihat').toEqual([]);
});
