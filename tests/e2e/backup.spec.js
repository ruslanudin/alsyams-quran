import { expect, openApp, test } from './fixtures.js';

const SAMPLE = {
  'nurquran-last-read': JSON.stringify({ number: 112, name: 'Al-Ikhlas', ayah: 3 }),
  'nurquran-asma-hafal': JSON.stringify([1, 2, 3]),
  'nurquran-arbain-hafal': JSON.stringify([1]),
};

test.describe('Sumber, status data, dan privasi', () => {
  test('halaman sumber menampilkan status data, lalu pindah ke kebijakan privasi', async ({ page }) => {
    // Buka satu surah agar ada data tersimpan untuk dihitung, lalu buka halaman sumber dari halaman itu juga.
    // Jangan pindah ke beranda dulu: WebKit di Playwright mengosongkan Cache Storage saat halaman berganti,
    // dan surah "Ayat hari ini" di beranda berganti setiap hari sehingga tidak selalu ada di rekaman HAR.
    await openApp(page, '/?nomor=112');
    await expect(page.locator('article.verse')).toHaveCount(4);
    await page.locator('#settings-button').click();
    await page.locator('#settings-dialog [data-info-open="sources"]').click();
    const sheet = page.locator('#info-sheet');
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('#info-sheet-title')).toHaveText('Sumber & data');
    // Al-Ikhlas.
    await expect(sheet.locator('.info-list')).toContainText(/Surah tersimpan untuk offline\s*[1-9]\d* dari 114/);
    await expect(sheet.locator('.info-sources li').first()).toContainText('EQuran.id');
    await expect(sheet.locator('.info-chip.pending').first()).toBeVisible();

    await sheet.locator('[data-info-open="privacy"]').click();
    await expect(sheet.locator('#info-sheet-title')).toHaveText('Kebijakan privasi');
    await expect(sheet).toContainText('Quran Foundation');
    await expect(sheet).toContainText('Nominatim');
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  });
});

test.describe('Data & privasi', () => {
  test.beforeEach(async ({ page }) => {
    // Menu Bagikan di HP tidak bisa diuji otomatis: paksa jalur unduhan biasa.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
    });
  });

  test('cadangkan, hapus semua, lalu pulihkan', async ({ page }) => {
    await openApp(page);
    await page.evaluate((sample) => Object.entries(sample).forEach(([key, value]) => localStorage.setItem(key, value)), SAMPLE);
    await page.reload();

    // Cadangkan
    await page.locator('#settings-button').click();
    await expect(page.locator('#data-summary')).toContainText('Hafalan Asmaul Husna: 3 dari 99');
    const downloadPromise = page.waitForEvent('download');
    await page.locator('#settings-dialog [data-backup-export]').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^alsyams-quran-cadangan-\d{4}-\d{2}-\d{2}\.json$/);
    const file = await download.path();

    // Hapus semua data
    await page.locator('#settings-dialog [data-data-clear]').click();
    const dataDialog = page.locator('#data-dialog');
    await expect(dataDialog).toContainText('Hafalan Hadis Arbain: 1 dari 42');
    await dataDialog.locator('[data-data-clear-confirm]').click();
    await expect(page.locator('.toast')).toContainText('telah dihapus');
    expect(await page.evaluate(() => localStorage.getItem('nurquran-asma-hafal'))).toBeNull();
    await expect(page.locator('a.surah-card.is-last-read')).toHaveCount(0);

    // Pulihkan
    await page.locator('#settings-button').click();
    const chooserPromise = page.waitForEvent('filechooser');
    await page.locator('#settings-dialog [data-backup-import]').click();
    await (await chooserPromise).setFiles(file);
    await expect(dataDialog).toContainText('Hafalan Asmaul Husna: 3 dari 99');
    await dataDialog.locator('[data-backup-confirm]').click();
    await expect(page.locator('.toast')).toContainText('berhasil dipulihkan');
    const restored = await page.evaluate((keys) => keys.map((key) => localStorage.getItem(key)), Object.keys(SAMPLE));
    expect(restored).toEqual(Object.values(SAMPLE));
    await expect(page.locator('a.surah-card.is-last-read')).toHaveAttribute('href', '/?nomor=112');
  });

  test('file yang bukan cadangan ditolak dengan pesan jelas', async ({ page }) => {
    await openApp(page);
    await page.locator('#settings-button').click();
    const chooserPromise = page.waitForEvent('filechooser');
    await page.locator('#settings-dialog [data-backup-import]').click();
    await (await chooserPromise).setFiles({ name: 'foto.json', mimeType: 'application/json', buffer: Buffer.from('{"bukan":"cadangan"}') });
    await expect(page.locator('.toast')).toContainText('bukan file cadangan');
    await expect(page.locator('#data-dialog')).toBeHidden();
  });
});
