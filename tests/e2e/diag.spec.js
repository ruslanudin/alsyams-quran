// SEMENTARA: diagnosa isi cache data di WebKit. Dihapus sebelum PR siap.
import { expect, openApp, test } from './fixtures.js';

test.describe('Diagnosa sementara', () => {
  test('isi cache data setelah membuka surah', async ({ page }, testInfo) => {
    const keys = () => page.evaluate(async () => {
      const names = await caches.keys();
      const out = {};
      for (const name of names) out[name] = (await (await caches.open(name)).keys()).map((r) => r.url);
      return out;
    });
    page.on('console', (msg) => { if (msg.type() === 'error' || msg.type() === 'warning') console.log(`DIAG ${testInfo.project.name} console`, msg.text()); });
    await openApp(page, '/?nomor=112');
    await expect(page.locator('article.verse')).toHaveCount(4);
    console.log(`DIAG ${testInfo.project.name} reader`, JSON.stringify(await keys()));
    const put = await page.evaluate(async () => {
      try {
        const cache = await caches.open('nurquran-data-v1');
        await cache.put(new Request('https://equran.id/api/v2/surat/999'), new Response('{"x":1}', { headers: { 'content-type': 'application/json' } }));
        return 'ok';
      } catch (error) { return String(error); }
    });
    console.log(`DIAG ${testInfo.project.name} manual put`, put);
    const direct = await page.evaluate(async () => {
      try {
        const response = await fetch('https://equran.id/api/v2/surat/112');
        const copy = response.clone();
        await (await caches.open('nurquran-data-v1')).put(new Request('https://equran.id/api/v2/surat/112?diag=1'), copy);
        return `ok ${response.status} ${response.type}`;
      } catch (error) { return String(error); }
    });
    console.log(`DIAG ${testInfo.project.name} routed put`, direct);
    await openApp(page);
    await page.waitForTimeout(1500);
    console.log(`DIAG ${testInfo.project.name} home`, JSON.stringify(await keys()));
  });
});
