import { expect, openApp, test } from './fixtures.js';

// Di HP, daftar surah ada di tab tersendiri: buka lewat tombol "Cari surah atau ayat".
async function searchFor(page, text) {
  const search = page.locator('#surah-search');
  if (!(await search.isVisible())) await page.getByRole('button', { name: /Cari surah atau ayat/ }).first().click();
  await search.fill(text);
}

test.describe('Beranda', () => {
  test('menampilkan 114 surah', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('.brand-name')).toContainText('Alsyams');
    await expect(page.locator('#surah-grid a.surah-card')).toHaveCount(114);
  });

  test('mencari surah lewat nama', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#surah-grid a.surah-card')).toHaveCount(114);
    await searchFor(page, 'yasin');
    await expect(page.locator('#surah-grid a.surah-card:visible')).toHaveCount(1);
    await expect(page.locator('#surah-grid a.surah-card:visible')).toContainText(/Yasin/i);
  });

  test('mencari ayat lewat rujukan 2:255', async ({ page }) => {
    await openApp(page);
    await expect(page.locator('#surah-grid a.surah-card')).toHaveCount(114);
    await searchFor(page, '2:255');
    await expect(page.locator('a[href*="nomor=2"][href*="255"]').first()).toBeVisible();
  });
});
