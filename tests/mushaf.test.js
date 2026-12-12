import { describe, expect, it } from 'vitest';
import {
  applyKemenagText, kemenagWords, loadMushafLayout, mushafBookMarkup, toArabicDigits,
} from '../src/mushaf.js';

const surahInfo = new Map([
  [8, { nama: 'الأنفال', namaLatin: 'Al-Anfal', jumlahAyat: 75 }],
  [9, { nama: 'التوبة', namaLatin: 'At-Taubah', jumlahAyat: 129 }],
  [10, { nama: 'يونس', namaLatin: 'Yunus', jumlahAyat: 109 }],
]);

const word = (surah, ayah, position, text, end = false) => ({ text, end, key: `${surah}:${ayah}`, surah, ayah, position });

function page(number, lines) {
  return { number, juz: 10, lines: new Map(Object.entries(lines).map(([line, words]) => [Number(line), words])) };
}

const markupOptions = {
  surahInfo,
  wordHtml: (text) => text,
  endAttrs: (item) => (item.surah === 9 || item.surah === 10 ? 'data-mark-ayah' : null),
  lastReadKey: '9:1',
};

describe('toArabicDigits', () => {
  it('mengubah angka latin ke angka Arab', () => {
    expect(toArabicDigits(286)).toBe('٢٨٦');
    expect(toArabicDigits('604')).toBe('٦٠٤');
  });
});

describe('kemenagWords', () => {
  it('tanda waqaf yang berdiri sendiri ikut kata sebelumnya', () => {
    expect(kemenagWords('ذَٰلِكَ ٱلْكِتَٰبُ لَا رَيْبَ ۛ فِيهِ')).toEqual(['ذَٰلِكَ', 'ٱلْكِتَٰبُ', 'لَا', 'رَيْبَ ۛ', 'فِيهِ']);
  });

  it('tanda di awal ayat ikut kata sesudahnya', () => {
    expect(kemenagWords('۞ إِنَّ ٱللَّهَ')).toEqual(['۞ إِنَّ', 'ٱللَّهَ']);
  });

  it('kata berlebih digabung ke kata terakhir agar tidak hilang', () => {
    expect(kemenagWords('ا ب ت ث', 2)).toEqual(['ا', 'ب ت ث']);
  });

  it('teks kosong aman', () => {
    expect(kemenagWords(null)).toEqual([]);
  });
});

describe('applyKemenagText', () => {
  it('mengganti teks kata dan nomor ayat tanpa mengubah tata letak', () => {
    const pages = [page(3, { 1: [word(2, 6, 1, 'A'), word(2, 6, 2, 'B'), word(2, 6, 3, '6', true)] })];
    const [result] = applyKemenagText(pages, new Map([['2:6', 'كلمة أخرى']]));
    expect(result.lines.get(1).map((item) => item.text)).toEqual(['كلمة', 'أخرى', '٦']);
    expect(pages[0].lines.get(1)[0].text).toBe('A');
  });

  it('ayat tanpa teks Kemenag dibiarkan apa adanya', () => {
    const pages = [page(3, { 1: [word(2, 7, 1, 'X')] })];
    expect(applyKemenagText(pages, new Map())[0].lines.get(1)[0].text).toBe('X');
  });
});

describe('loadMushafLayout', () => {
  const verse = (key, pageNumber, line) => ({
    verse_key: key,
    juz_number: 1,
    page_number: pageNumber,
    words: [
      { position: 1, text_qpc_hafs: `w-${key}`, line_number: line, page_number: pageNumber, char_type_name: 'word' },
      { position: 2, text_qpc_hafs: '١', line_number: line, page_number: pageNumber, char_type_name: 'end' },
    ],
  });

  it('memuat halaman pasangan agar tampilan dua halaman tidak kosong', async () => {
    const requested = [];
    const getJson = async (url) => {
      requested.push(url);
      if (url.includes('by_chapter')) return { verses: [verse('5:1', 106, 3), verse('5:2', 107, 1)] };
      const pageNumber = Number(url.match(/by_page\/(\d+)/)[1]);
      return { verses: [verse(`x:${pageNumber}`.replace('x', '4'), pageNumber, 1)] };
    };
    const pages = await loadMushafLayout({ chapter: 5 }, getJson);
    expect(pages.map((item) => item.number)).toEqual([105, 106, 107, 108]);
    expect(requested.some((url) => url.includes('by_page/105'))).toBe(true);
    expect(requested.some((url) => url.includes('by_page/108'))).toBe(true);
  });

  it('gagal pada halaman pasangan tidak membatalkan pemuatan', async () => {
    const getJson = async (url) => {
      if (url.includes('by_chapter')) return { verses: [verse('5:1', 106, 3)] };
      if (url.includes('by_page/105')) throw new Error('jaringan');
      return { verses: [verse('5:1', 106, 3)] };
    };
    const pages = await loadMushafLayout({ chapter: 5 }, getJson);
    expect(pages.map((item) => item.number)).toEqual([106]);
  });

  it('data kosong menghasilkan galat', async () => {
    await expect(loadMushafLayout({ juz: 1 }, async () => ({ verses: [] }))).rejects.toThrow();
  });
});

describe('mushafBookMarkup', () => {
  it('At-Taubah tidak diawali basmalah', () => {
    const html = mushafBookMarkup([page(187, {
      1: [word(8, 75, 1, 'آخر'), word(8, 75, 2, '٧٥', true)],
      4: [word(9, 1, 1, 'بَرَاءَةٌ'), word(9, 1, 2, '١', true)],
    })], markupOptions);
    expect(html).toContain('mushaf-surah-frame');
    expect(html).not.toContain('mushaf-basmalah');
  });

  it('surah lain diawali judul dan basmalah', () => {
    const html = mushafBookMarkup([page(208, {
      1: [word(9, 129, 1, 'آخر'), word(9, 129, 2, '١٢٩', true)],
      4: [word(10, 1, 1, 'الر'), word(10, 1, 2, '١', true)],
    })], markupOptions);
    expect(html).toContain('mushaf-surah-frame');
    expect(html).toContain('mushaf-basmalah');
  });

  it('nomor ayat menjadi tombol penanda; ayat di luar surah hanya teks', () => {
    const html = mushafBookMarkup([page(187, {
      1: [word(8, 75, 1, 'آخر'), word(8, 75, 2, '٧٥', true)],
      4: [word(9, 1, 1, 'بَرَاءَةٌ'), word(9, 1, 2, '١', true)],
    })], markupOptions);
    expect(html).toMatch(/<button[^>]*class="mushaf-end last-read"[^>]*data-key="9:1"[^>]*aria-label="Tandai ayat 1 sebagai bacaan terakhir"/);
    expect(html).toMatch(/<span class="mushaf-end outside" data-key="8:75">/);
  });

  it('halaman genap pertama diberi halaman pengisi di depan', () => {
    const html = mushafBookMarkup([page(208, { 1: [word(10, 2, 1, 'ا')] })], markupOptions);
    expect(html.indexOf('placeholder')).toBeLessThan(html.indexOf('data-page="208"'));
  });
});
