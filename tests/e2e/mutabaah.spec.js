import { expect, openApp, test } from './fixtures.js';

test.describe('Mutabaah Yaumiyah', () => {
  test('pilih peran, isi amalan harian, paraf, lalu tersimpan setelah dimuat ulang', async ({ page }) => {
    await openApp(page, '/?kategori=mutabaah');
    const section = page.locator('#mutabaah-catalog');
    await expect(section.locator('.mutabaah-welcome')).toBeVisible();
    await section.locator('[data-mt-role="santri"]').click();
    await expect(section.locator('.mutabaah-row')).toHaveCount(17);
    await section.locator('.mutabaah-identity-form [data-mt-profile="name"]').fill('Fulan bin Fulan');
    await section.locator('.mutabaah-identity-form [data-mt-profile="group"]').fill('7A');
    await section.locator('[data-mt-profile-done]').click();
    await expect(section.locator('.mutabaah-identity strong')).toHaveText('Fulan bin Fulan · 7A');

    await section.locator('[data-mt-toggle="dzikir-pagi"]').click();
    await expect(section.locator('[data-mt-toggle="dzikir-pagi"]')).toHaveAttribute('aria-pressed', 'true');
    await section.locator('[data-mt-input="tilawah"]').fill('5');
    await section.locator('[data-mt-input="tilawah"]').blur();
    await section.locator('[data-mt-step="fardhu-waktu"][data-delta="1"]').click();
    await expect(section.locator('[data-mt-input="fardhu-waktu"]')).toHaveValue('1');
    await expect(section.locator('.mutabaah-progress strong')).toHaveText('2 dari 16 amalan mencapai target');

    await section.locator('[data-mt-signer]').fill('Ibu Aisyah');
    await section.locator('[data-mt-paraf]').click();
    await expect(section.locator('.mutabaah-paraf.done')).toContainText('Ibu Aisyah');

    await page.reload();
    await expect(section.locator('[data-mt-input="tilawah"]')).toHaveValue('5');
    await expect(section.locator('.mutabaah-paraf.done')).toBeVisible();
  });

  test('rekap menampilkan ringkasan dan lembar cetak', async ({ page }) => {
    await page.addInitScript(() => { window.print = () => { window.__printed = true; }; });
    await openApp(page, '/?kategori=mutabaah');
    const section = page.locator('#mutabaah-catalog');
    await section.locator('[data-mt-role="umum"]').click();
    await section.locator('[data-mt-toggle="olahraga"]').click();
    await section.locator('[data-mt-view="rekap"]').click();
    await expect(section.locator('.mutabaah-stat').nth(1)).toContainText('Hari terisi');
    await expect(section.locator('.mutabaah-bar')).toHaveCount(7);
    await section.locator('[data-mt-range="30"]').click();
    await expect(section.locator('.mutabaah-bar')).toHaveCount(30);
    await section.locator('[data-mt-print]').click();
    await expect.poll(() => page.evaluate(() => window.__printed === true)).toBe(true);
    await expect(page.locator('#mutabaah-print table.sheet tbody tr.g')).toHaveCount(5);
  });
});
