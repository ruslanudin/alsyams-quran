import { expect, openApp, test } from './fixtures.js';

test.describe('Pembaca surah', () => {
  test('menampilkan semua ayat Al-Ikhlas', async ({ page }) => {
    await openApp(page, '/?nomor=112');
    await expect(page.locator('article.verse')).toHaveCount(4);
    await expect(page.locator('article.verse').first().locator('.arabic-text')).toBeVisible();
    // Teks berwarna tajwid disembunyikan dari pembaca layar; pembaca layar mendapat teks utuh tanpa
    // karakter penyambung tersembunyi (U+200D).
    const split = page.locator('article.verse .arabic-text > [aria-hidden="true"]');
    expect(await split.count()).toBeGreaterThan(0);
    const spoken = await page.locator('article.verse .arabic-text > .sr-arabic').allTextContents();
    expect(spoken).toHaveLength(await split.count());
    for (const text of spoken) {
      expect(text.length).toBeGreaterThan(5);
      expect(text).not.toContain('\u200D');
    }
  });

  test('surah tetap terbuka walau server terjemahan Inggris tidak menjawab', async ({ page }) => {
    // Terjemahan Inggris mati secara bawaan: halaman tidak boleh menunggu servernya.
    await page.route(/en\.pickthall/, () => {});
    await openApp(page, '/?nomor=112');
    await expect(page.locator('article.verse')).toHaveCount(4, { timeout: 5000 });
  });

  test('penanda bacaan hanya berubah lewat tombol, dan bisa dibatalkan', async ({ page }) => {
    await openApp(page, '/?nomor=112');
    await expect(page.locator('article.verse')).toHaveCount(4);
    // Membuka surah atau mengetuk ayat tidak mengubah penanda.
    await page.locator('#ayah-3 .arabic-text').click();
    await expect(page.locator('article.verse.last-read')).toHaveCount(0);

    await page.locator('[data-bookmark="2"]').click();
    await expect(page.locator('#ayah-2')).toHaveClass(/last-read/);
    const toast = page.locator('.toast');
    await expect(toast).toContainText('Ayat 2 ditandai');
    await toast.getByRole('button', { name: 'Batalkan' }).click();
    await expect(page.locator('article.verse.last-read')).toHaveCount(0);

    await page.locator('[data-bookmark="3"]').click();
    await expect(page.locator('#ayah-3')).toHaveClass(/last-read/);
    await openApp(page, '/');
    await expect(page.locator('a.surah-card.is-last-read')).toHaveAttribute('href', '/?nomor=112');
  });

  test('surah panjang digambar bertahap sampai lengkap, dan lompat ke ayat tetap jalan', async ({ page }) => {
    await openApp(page, '/?nomor=36');
    await expect(page.locator('article.verse').first()).toBeVisible();
    // Ayat sisanya ditambahkan saat browser senggang, sampai semuanya ada.
    await expect(page.locator('article.verse')).toHaveCount(83);
    await page.locator('[data-bookmark="80"]').click();
    await expect(page.locator('#ayah-80')).toHaveClass(/last-read/);
  });

  test('membuka ayat jauh di surah panjang langsung menampilkan ayat itu', async ({ page }) => {
    await openApp(page, '/?nomor=36&ayat=75');
    await expect(page.locator('#ayah-75')).toBeInViewport();
    await expect(page.locator('article.verse')).toHaveCount(83);
    await expect(page.locator('#ayah-75')).toBeInViewport();
  });
});
