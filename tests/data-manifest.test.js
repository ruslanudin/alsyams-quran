import { describe, expect, it } from 'vitest';
import manifest from '../src/data-manifest.json';
import { buildManifest } from '../scripts/data-manifest.mjs';

describe('manifest data bawaan', () => {
  it('sidik jari setiap berkas data sama dengan yang tercatat (jalankan npm run data:manifest bila data sengaja diubah)', () => {
    const current = buildManifest();
    for (const file of manifest.files) {
      const now = current.files.find((item) => item.path === file.path);
      expect(now?.sha256, `${file.path} berubah`).toBe(file.sha256);
    }
    expect(current.files.map((file) => file.path)).toEqual(manifest.files.map((file) => file.path));
    expect(current.version).toBe(manifest.version);
  });
});
