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

  test('pengingat di beranda dan tanda di ikon saat hari ini belum diisi', async ({ page }) => {
    await page.addInitScript(() => {
      window.__badge = [];
      navigator.setAppBadge = async () => { window.__badge.push('set'); };
      navigator.clearAppBadge = async () => { window.__badge.push('clear'); };
      if (!localStorage.getItem('nurquran-mutabaah')) localStorage.setItem('nurquran-mutabaah', JSON.stringify({ role: 'umum' }));
    });
    await openApp(page);
    const card = page.locator('.mutabaah-home');
    await expect(card).toHaveClass(/is-reminder/);
    await expect(card).toContainText('Mutabaah hari ini belum diisi');
    // Sudah dipakai: kartunya naik ke bawah jadwal shalat, tidak lagi di dasar beranda.
    await expect(page.locator('#prayer-times + .mutabaah-home')).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => window.__badge.at(-1))).toBe('set');

    // Dibuka lewat alamat kartu, bukan klik: klik memicu transisi tampilan antarhalaman, dan Chromium
    // melempar galat "Transition was aborted" bila halaman berikutnya dibuka sebelum transisinya selesai.
    await expect(card).toHaveAttribute('href', '/?kategori=mutabaah');
    await openApp(page, '/?kategori=mutabaah');
    const section = page.locator('#mutabaah-catalog');
    await section.locator('[data-mt-toggle="olahraga"]').click();
    await expect.poll(() => page.evaluate(() => window.__badge.at(-1))).toBe('clear');
    await openApp(page);
    await expect(page.locator('.mutabaah-home')).not.toHaveClass(/is-reminder/);
  });

  test('notifikasi jam 20.00 bila hari ini belum diisi, sekali sehari', async ({ page }) => {
    // Notifikasi diganti tiruan yang mencatat panggilan: notifikasi sungguhan tidak bisa diperiksa dari tes.
    await page.addInitScript(() => {
      window.__notes = [];
      class FakeNotification {
        static permission = 'default';
        static async requestPermission() { FakeNotification.permission = 'granted'; return 'granted'; }
        constructor(title, options) { window.__notes.push({ title, ...options }); }
      }
      window.Notification = FakeNotification;
      if (!localStorage.getItem('nurquran-mutabaah')) localStorage.setItem('nurquran-mutabaah', JSON.stringify({ role: 'umum' }));
    });
    // Jam ditulis dengan zona WIB, sama dengan timezoneId browser di playwright.config.js. new Date(2026, 11, 21, 19, 59)
    // memakai zona komputer penjalan tes: di CI (UTC) browser akan melihatnya sebagai 02.59 WIB.
    await page.clock.install({ time: new Date('2026-12-21T19:59:00+07:00') });
    await openApp(page, '/?kategori=mutabaah');
    const section = page.locator('#mutabaah-catalog');
    await section.locator('[data-mt-view="atur"]').click();
    await section.locator('[data-mt-notify]').check();
    await expect(page.getByText('Notifikasi jam 20.00 aktif')).toBeVisible();
    expect(await page.evaluate(() => window.__notes.length)).toBe(0);

    await page.clock.fastForward('01:05');
    await expect.poll(() => page.evaluate(() => window.__notes.length)).toBe(1);
    const note = await page.evaluate(() => window.__notes[0]);
    expect(note.title).toBe('Mutabaah hari ini belum diisi');
    expect(note.tag).toBe('mutabaah-2026-12-21');
    expect(note.data.url).toBe('/?kategori=mutabaah');

    // Kembali dilihat pada malam yang sama: tidak diberi notifikasi lagi.
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.clock.fastForward('30:00');
    expect(await page.evaluate(() => window.__notes.length)).toBe(1);

    // Pilihan per perangkat: tidak ikut cadangan, tetapi tetap menyala setelah dimuat ulang.
    await page.reload();
    await section.locator('[data-mt-view="atur"]').click();
    await expect(section.locator('[data-mt-notify]')).toBeChecked();
  });
});

test.describe('Navigasi bawah', () => {
  test('memuat Mutabaah dan semua tulisannya utuh di layar sempit', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Hanya di HP');
    for (const width of [360, 412]) {
      await page.setViewportSize({ width, height: 760 });
      await openApp(page);
      const nav = page.locator('nav.bottom-nav');
      await expect(nav.locator('button')).toHaveCount(7);
      const cut = await nav.locator('button span').evaluateAll((labels) => labels
        .filter((label) => label.scrollWidth > label.clientWidth).map((label) => label.textContent));
      expect(cut, `tulisan terpotong di lebar ${width}px`).toEqual([]);
    }
    await page.locator('nav.bottom-nav [data-nav="mutabaah"]').click();
    await expect(page.locator('#mutabaah-catalog')).toBeVisible();
    await expect(page.locator('nav.bottom-nav [data-nav="mutabaah"]')).toHaveAttribute('aria-current', 'page');
    await expect(page).toHaveURL(/kategori=mutabaah/);
  });
});

test.describe('Ajakan pasang aplikasi', () => {
  test('muncul di HP, bisa ditutup, lalu tidak muncul lagi', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Hanya di HP');
    await page.addInitScript(() => {
      if (!sessionStorage.getItem('sudah-dihapus')) {
        sessionStorage.setItem('sudah-dihapus', '1');
        localStorage.removeItem('nurquran-install-later');
      }
    });
    await openApp(page);
    const banner = page.locator('#install-banner');
    await expect(banner).toBeVisible({ timeout: 10_000 });
    await expect(banner).toContainText('Pasang Alsyams Qur');
    await banner.locator('[data-install-later]').click();
    await expect(banner).toHaveCount(0);
    expect(await page.evaluate(() => Number(localStorage.getItem('nurquran-install-later')) > 0)).toBe(true);
    await page.reload();
    await page.waitForTimeout(5000);
    await expect(page.locator('#install-banner')).toHaveCount(0);
  });
});
