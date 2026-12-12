import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COLLECTION, addCollection, deleteCollection, getSavedItem, isSaved, removeItem,
  renameCollection, saveItem, savedCount, savedState,
} from '../src/saved.js';

describe('saved', () => {
  it('keadaan awal hanya berisi koleksi Favorit', () => {
    expect(savedState()).toEqual({ collections: [{ id: DEFAULT_COLLECTION, name: 'Favorit' }], items: [] });
    expect(savedCount()).toBe(0);
  });

  it('menyimpan, memperbarui, dan menghapus ayat', () => {
    expect(saveItem({ surah: 2, ayah: 255, collections: [DEFAULT_COLLECTION], note: '  Ayat Kursi  ' })).toBe(true);
    expect(isSaved(2, 255)).toBe(true);
    expect(getSavedItem(2, 255).note).toBe('Ayat Kursi');

    saveItem({ surah: 2, ayah: 255, collections: [DEFAULT_COLLECTION], note: 'baru' });
    expect(savedCount()).toBe(1);
    expect(getSavedItem(2, 255).note).toBe('baru');

    removeItem(2, 255);
    expect(isSaved(2, 255)).toBe(false);
  });

  it('tanpa koleksi yang valid berarti dihapus', () => {
    saveItem({ surah: 1, ayah: 1, collections: [DEFAULT_COLLECTION] });
    expect(saveItem({ surah: 1, ayah: 1, collections: ['tidak-ada'] })).toBe(false);
    expect(isSaved(1, 1)).toBe(false);
  });

  it('nama koleksi dirapikan, dibatasi 40 huruf, dan tidak boleh kembar', () => {
    expect(addCollection('   ')).toBeNull();
    const id = addCollection('  Hafalan  ');
    expect(addCollection('HAFALAN')).toBe(id);
    expect(addCollection('favorit')).toBe(DEFAULT_COLLECTION);
    const long = addCollection('x'.repeat(60));
    expect(savedState().collections.find((item) => item.id === long).name).toHaveLength(40);
  });

  it('dua koleksi yang dibuat berurutan mendapat id berbeda', () => {
    const first = addCollection('Pagi');
    const second = addCollection('Petang');
    expect(first).not.toBe(second);
    expect(savedState().collections).toHaveLength(3);
  });

  it('mengganti nama koleksi', () => {
    const id = addCollection('Lama');
    renameCollection(id, '  Baru ');
    expect(savedState().collections.find((item) => item.id === id).name).toBe('Baru');
    renameCollection(id, '   ');
    expect(savedState().collections.find((item) => item.id === id).name).toBe('Baru');
  });

  it('menghapus koleksi ikut menghapus ayat yang tidak punya koleksi lain', () => {
    const id = addCollection('Tadabbur');
    saveItem({ surah: 1, ayah: 1, collections: [id] });
    saveItem({ surah: 1, ayah: 2, collections: [id, DEFAULT_COLLECTION] });
    deleteCollection(id);
    expect(isSaved(1, 1)).toBe(false);
    expect(getSavedItem(1, 2).collections).toEqual([DEFAULT_COLLECTION]);
  });

  it('koleksi Favorit tidak bisa dihapus', () => {
    saveItem({ surah: 1, ayah: 1, collections: [DEFAULT_COLLECTION] });
    deleteCollection(DEFAULT_COLLECTION);
    expect(isSaved(1, 1)).toBe(true);
  });

  it('data rusak kembali ke keadaan awal', () => {
    localStorage.setItem('nurquran-saved', 'rusak');
    expect(savedCount()).toBe(0);
    localStorage.setItem('nurquran-saved', JSON.stringify({ collections: [], items: [] }));
    expect(savedState().collections[0].id).toBe(DEFAULT_COLLECTION);
  });
});
