import { expect, openApp, test } from './fixtures.js';

test.describe('Pengaturan', () => {
  test('tema tersimpan setelah halaman dimuat ulang', async ({ page }) => {
    await openApp(page);
    await page.locator('#settings-button').click();
    const dialog = page.locator('#settings-dialog');
    await expect(dialog).toBeVisible();
    await dialog.locator('[data-theme-choice="dark"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('ukuran huruf Arab berubah lewat penggeser', async ({ page }) => {
    await openApp(page, '/?nomor=112');
    await expect(page.locator('article.verse')).toHaveCount(4);
    // Ukuran huruf Arab yang benar-benar tampil di layar.
    const size = () => page.locator('article.verse .arabic-text').first().evaluate((node) => parseFloat(getComputedStyle(node).fontSize));
    const before = await size();
    await page.locator('#settings-button').click();
    const slider = page.locator('#settings-dialog [data-text-size="arabicLevel"]').first();
    await slider.focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(size).toBeGreaterThan(before);
    const bigger = await size();
    // Tersimpan, lalu tetap sama setelah dimuat ulang.
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('nurquran-settings'))?.arabicLevel)).toBe(Number(await slider.inputValue()));
    await page.reload();
    await expect(page.locator('article.verse')).toHaveCount(4);
    await expect.poll(size).toBe(bigger);
  });

  test('dialog tertutup dengan tombol Escape', async ({ page }) => {
    await openApp(page);
    await page.locator('#settings-button').click();
    await expect(page.locator('#settings-dialog')).toBeVisible();
    // Tentang aplikasi memuat tautan kutipan ke DOI Zenodo (semua versi).
    await expect(page.locator('#settings-dialog .about-cite')).toHaveAttribute('href', 'https://doi.org/10.5281/zenodo.25506679');
    await page.keyboard.press('Escape');
    await expect(page.locator('#settings-dialog')).toBeHidden();
  });
});
