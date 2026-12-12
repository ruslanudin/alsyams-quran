import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteAllAudio, deleteAudio, downloadAudio, downloadedCount, isDownloaded, syncDownloadedWithCache, totalDownloadedBytes,
} from '../src/audio-offline.js';

// Cache Storage tiruan di memori.
class MemoryCache {
  entries = new Map();
  async match(request) { return this.entries.get(String(request.url ?? request))?.clone() ?? undefined; }
  async put(request, response) { this.entries.set(String(request.url ?? request), response); }
  async delete(request) { return this.entries.delete(String(request.url ?? request)); }
  async keys() { return [...this.entries.keys()].map((url) => ({ url })); }
}

class MemoryCacheStorage {
  caches = new Map();
  async open(name) {
    if (!this.caches.has(name)) this.caches.set(name, new MemoryCache());
    return this.caches.get(name);
  }
  async delete(name) { return this.caches.delete(name); }
}

const QARI = '05';
const fatihah = Array.from({ length: 7 }, (_, i) => [1, i + 1]);
const mp3 = (size = 4000) => new Response(new Uint8Array(size), { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
const ayahOf = (url) => Number(String(url).slice(-7, -4));

let fetchMock;

beforeEach(() => {
  globalThis.caches = new MemoryCacheStorage();
  fetchMock = vi.fn(async () => mp3());
  globalThis.fetch = fetchMock;
});

afterEach(() => {
  vi.useRealTimers();
  delete globalThis.caches;
});

describe('downloadAudio', () => {
  it('mengunduh, mencatat, dan menghitung ukuran', async () => {
    const progress = [];
    await downloadAudio(QARI, fatihah, { onProgress: (done, total) => progress.push([done, total]) });
    expect(downloadedCount(QARI, fatihah)).toBe(7);
    expect(isDownloaded(QARI, 1, 7)).toBe(true);
    expect(totalDownloadedBytes()).toBe(7 * 4000);
    expect(progress.at(0)).toEqual([0, 7]);
    expect(progress.at(-1)).toEqual([7, 7]);
    expect(fetchMock.mock.calls[0][0]).toMatch(/^https:\/\/everyayah\.com\/data\/Alafasy_128kbps\/001001\.mp3$/);
  });

  it('melanjutkan: ayat yang sudah tersimpan tidak diunduh ulang', async () => {
    await downloadAudio(QARI, fatihah.slice(0, 3));
    fetchMock.mockClear();
    await downloadAudio(QARI, fatihah);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('gangguan sementara dicoba ulang lalu berhasil', async () => {
    let failures = 0;
    fetchMock.mockImplementation(async (url) => {
      if (ayahOf(url) === 3 && failures < 2) { failures += 1; throw new TypeError('Failed to fetch'); }
      return mp3();
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const run = downloadAudio(QARI, fatihah);
    await vi.runAllTimersAsync();
    await run;
    expect(downloadedCount(QARI, fatihah)).toBe(7);
    expect(failures).toBe(2);
  });

  it('404 tidak dicoba ulang dan menghentikan semua jalur', async () => {
    const many = Array.from({ length: 100 }, (_, i) => [2, i + 1]);
    fetchMock.mockImplementation(async (url, { signal }) => {
      if (ayahOf(url) === 5) return new Response('', { status: 404 });
      await new Promise((resolve) => { setTimeout(resolve, 5); });
      if (signal.aborted) throw new DOMException('Dibatalkan', 'AbortError');
      return mp3();
    });
    await expect(downloadAudio(QARI, many)).rejects.toThrow(/Audio 2:5 gagal diunduh \(404\)/);
    const saved = downloadedCount(QARI, many);
    await new Promise((resolve) => { setTimeout(resolve, 50); });
    // Setelah gagal, tidak ada jalur yang terus mengunduh di belakang layar.
    expect(downloadedCount(QARI, many)).toBe(saved);
    expect(saved).toBeLessThan(20);
    expect(fetchMock.mock.calls.filter(([url]) => ayahOf(url) === 5)).toHaveLength(1);
  });

  it('halaman login WiFi publik tidak disimpan sebagai audio', async () => {
    fetchMock.mockImplementation(async () => new Response('<html>login</html>'.repeat(200), { headers: { 'Content-Type': 'text/html' } }));
    await expect(downloadAudio(QARI, fatihah)).rejects.toThrow(/bukan file audio/);
    expect(downloadedCount(QARI, fatihah)).toBe(0);
  });

  it('file terlalu kecil ditolak', async () => {
    fetchMock.mockImplementation(async () => mp3(10));
    await expect(downloadAudio(QARI, fatihah)).rejects.toThrow(/bukan file audio/);
  });

  it('koneksi macet dihentikan oleh batas waktu', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fetchMock.mockImplementation((_url, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    }));
    const run = downloadAudio(QARI, [[1, 1]]);
    const check = expect(run).rejects.toThrow(/batas waktu/);
    await vi.runAllTimersAsync();
    await check;
    expect(fetchMock).toHaveBeenCalledTimes(3); // 1 + 2 percobaan ulang
  });

  it('dibatalkan pengguna: berhenti dengan AbortError', async () => {
    const controller = new AbortController();
    fetchMock.mockImplementation(async (url, { signal }) => {
      if (ayahOf(url) === 2) controller.abort();
      if (signal.aborted) throw new DOMException('aborted', 'AbortError');
      return mp3();
    });
    await expect(downloadAudio(QARI, fatihah, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('unduhan baru menghentikan unduhan sebelumnya', async () => {
    const juz = Array.from({ length: 200 }, (_, i) => [2, i + 1]);
    fetchMock.mockImplementation(async (url, { signal }) => {
      await new Promise((resolve) => { setTimeout(resolve, 2); });
      if (signal.aborted) throw new DOMException('aborted', 'AbortError');
      return mp3();
    });
    const first = downloadAudio(QARI, juz);
    await new Promise((resolve) => { setTimeout(resolve, 10); });
    const second = downloadAudio(QARI, fatihah);
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    await second;
    expect(downloadedCount(QARI, fatihah)).toBe(7);
    expect(downloadedCount(QARI, juz)).toBeLessThan(200);
  });
});

describe('catatan unduhan dan file di perangkat', () => {
  it('file yang hilang ditandai belum diunduh agar bisa diunduh ulang', async () => {
    await downloadAudio(QARI, fatihah);
    const cache = await caches.open('nurquran-audio-v1');
    await cache.delete('https://everyayah.com/data/Alafasy_128kbps/001003.mp3');
    expect(await syncDownloadedWithCache(QARI)).toBe(true);
    expect(isDownloaded(QARI, 1, 3)).toBe(false);
    expect(downloadedCount(QARI, fatihah)).toBe(6);
    expect(totalDownloadedBytes()).toBe(6 * 4000);
    expect(await syncDownloadedWithCache(QARI)).toBe(false);

    fetchMock.mockClear();
    await downloadAudio(QARI, fatihah);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(downloadedCount(QARI, fatihah)).toBe(7);
  });

  it('seluruh cache audio hilang: catatan dikosongkan', async () => {
    await downloadAudio(QARI, fatihah);
    await caches.delete('nurquran-audio-v1');
    await syncDownloadedWithCache(QARI);
    expect(totalDownloadedBytes()).toBe(0);
    expect(downloadedCount(QARI, fatihah)).toBe(0);
  });

  it('hapus sebagian dan hapus semua', async () => {
    await downloadAudio(QARI, fatihah);
    await deleteAudio(QARI, fatihah.slice(0, 2));
    expect(downloadedCount(QARI, fatihah)).toBe(5);
    expect(totalDownloadedBytes()).toBe(5 * 4000);
    await deleteAllAudio();
    expect(downloadedCount(QARI, fatihah)).toBe(0);
    expect(totalDownloadedBytes()).toBe(0);
  });

  it('qari yang tidak didukung ditolak', async () => {
    await expect(downloadAudio('sinkron', fatihah)).rejects.toThrow(/belum mendukung/);
  });
});
