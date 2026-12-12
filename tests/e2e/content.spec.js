import { expect, openApp, test } from './fixtures.js';

test.describe('Asmaul Husna', () => {
  test('99 nama, pencarian longgar, dan detail', async ({ page }) => {
    await openApp(page, '/?kategori=asmaulhusna');
    await expect(page.locator('[data-asma-open]')).toHaveCount(99);
    await page.locator('#asma-search').fill('qudus');
    await expect(page.locator('[data-asma-open]').first()).toBeVisible();
    await expect(page.locator('#asma-grid')).toContainText(/Quddus/i);
    await page.locator('[data-asma-open]').first().click();
    await expect(page.locator('dialog[open]')).toContainText(/Quddus/i);
  });
});

test.describe('Hadis Arbain', () => {
  test('42 hadis, pencarian, dan pembaca', async ({ page }) => {
    await openApp(page, '/?kategori=arbain');
    // Di luar daftar ada satu kartu lagi: "Hadis pekan ini".
    await expect(page.locator('#arbain-list [data-arbain-open]')).toHaveCount(42);
    await page.locator('#arbain-search').fill('niat');
    await expect(page.locator('#arbain-list [data-arbain-open="1"]')).toBeVisible();
    await page.locator('#arbain-list [data-arbain-open="1"]').click();
    await expect(page.locator('#hadith-reader')).toBeVisible();
    await expect(page.locator('#hadith-reader')).toContainText(/niat/i);
  });
});

test.describe("Al-Ma'tsurat", () => {
  test('hitungan dzikir bertambah dan tersimpan', async ({ page }) => {
    await openApp(page, '/?kategori=almatsurat&waktu=pagi');
    const counter = page.locator('.dhikr-counter[data-almatsurat-count="istiadha"]');
    await expect(counter).toBeVisible();
    await expect(counter).toHaveAttribute('aria-label', /: 0 dari 1/);
    await counter.click();
    await expect(counter).toHaveAttribute('aria-label', /: 1 dari 1/);
    await page.reload();
    await expect(page.locator('.dhikr-counter[data-almatsurat-count="istiadha"]')).toHaveAttribute('aria-label', /: 1 dari 1/);
  });
});
