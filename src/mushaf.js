// Tampilan mushaf per halaman seperti Al-Qur'an cetak (Mushaf Madinah, 604 halaman, 15 baris).
// Letak setiap kata (halaman & baris) berasal dari QuranCDN, jadi pemenggalan barisnya sama dengan mushaf cetak.
const API = 'https://api.qurancdn.com/api/qdc';
// text_qpc_hafs dipasangkan dengan huruf KFGQPC Hafs (huruf Mushaf Madinah) yang lebih besar dan jelas.
const WORD_QUERY = 'words=true&word_fields=text_uthmani,text_qpc_hafs,line_number,page_number';
export const MUSHAF_FONT = 'UthmanicHafs';
const LINES_PER_PAGE = 15;
const LINE_HEIGHT_EM = 1.95;
const BASMALAH = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
const SPREAD_QUERY = '(min-width: 900px)';

// ---------- Teks Kemenag (Rasm Usmani Indonesia) di tata letak halaman ----------
// Halaman & baris tetap mengikuti data Mushaf Madinah; teks tiap kata diganti dengan kata yang sama
// dari teks Kemenag (EQuran.id). Jumlah kata keduanya hampir selalu sama.
const ARABIC_LETTER = /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF]/;

// Memecah teks ayat menjadi kata. Tanda waqaf yang berdiri sendiri ikut kata sebelumnya,
// tanda di awal ayat (mis. ۞) ikut kata sesudahnya.
export function kemenagWords(text, count = 0) {
  const words = [];
  let lead = '';
  for (const token of String(text ?? '').trim().split(/\s+/)) {
    if (!token) continue;
    if (!ARABIC_LETTER.test(token)) {
      if (words.length) words[words.length - 1] += ` ${token}`;
      else lead += `${token} `;
    } else {
      words.push(lead + token);
      lead = '';
    }
  }
  // Bila teks Kemenag punya kata lebih banyak, sisanya digabung ke kata terakhir agar tidak hilang.
  if (count > 0 && words.length > count) words.splice(count - 1, words.length, words.slice(count - 1).join(' '));
  return words;
}

export function applyKemenagText(pages, textByKey) {
  const wordCount = new Map();
  for (const page of pages) {
    for (const words of page.lines.values()) {
      for (const word of words) if (!word.end) wordCount.set(word.key, Math.max(wordCount.get(word.key) ?? 0, word.position));
    }
  }
  const wordsByKey = new Map();
  const wordsOf = (key) => {
    if (!wordsByKey.has(key)) wordsByKey.set(key, textByKey.has(key) ? kemenagWords(textByKey.get(key), wordCount.get(key)) : null);
    return wordsByKey.get(key);
  };
  return pages.map((page) => ({
    ...page,
    lines: new Map([...page.lines].map(([line, words]) => [line, words.map((word) => {
      const kemenag = wordsOf(word.key);
      if (!kemenag) return word;
      if (word.end) return { ...word, text: toArabicDigits(word.ayah) };
      return { ...word, text: kemenag[word.position - 1] ?? '' };
    }).filter((word) => word.text)])),
  }));
}

export function toArabicDigits(value) {
  return String(value).replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[digit]);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

// Nama surah dari data memuat tanda baca Qur'ani (mis. ۤ) yang tampil janggal di judul.
function surahTitle(surahInfo, number) {
  return String(surahInfo.get(number)?.nama ?? '').replace(/[\u06D6-\u06ED]/g, '');
}

function collectPages(verses, pages) {
  for (const verse of verses) {
    const [surah, ayah] = verse.verse_key.split(':').map(Number);
    for (const word of verse.words ?? []) {
      const pageNumber = word.page_number ?? verse.page_number;
      let page = pages.get(pageNumber);
      if (!page) {
        page = { number: pageNumber, juz: verse.juz_number, lines: new Map() };
        pages.set(pageNumber, page);
      }
      if (!page.lines.has(word.line_number)) page.lines.set(word.line_number, []);
      page.lines.get(word.line_number).push({
        text: word.text_qpc_hafs || word.text_uthmani,
        end: word.char_type_name === 'end',
        key: verse.verse_key,
        surah,
        ayah,
        position: word.position,
      });
    }
  }
}

// Memuat semua halaman yang memuat sebuah surah atau juz. Halaman pertama dan terakhir dimuat utuh
// agar ayat surah lain di halaman yang sama juga tampil, persis seperti di mushaf. Halaman pasangannya
// (yang berhadapan di mushaf terbuka) juga dimuat, agar tampilan dua halaman tidak menyisakan halaman kosong.
export async function loadMushafLayout({ chapter, juz }, getJson) {
  const url = chapter
    ? `${API}/verses/by_chapter/${chapter}?${WORD_QUERY}&per_page=300`
    : `${API}/verses/by_juz/${juz}?${WORD_QUERY}&per_page=1000`;
  const result = await getJson(url);
  if (!Array.isArray(result.verses) || !result.verses.length) throw new Error('Data halaman mushaf kosong.');
  const pages = new Map();
  collectPages(result.verses, pages);
  const numbers = [...pages.keys()].sort((a, b) => a - b);
  const first = numbers[0];
  const last = numbers[numbers.length - 1];
  const fullPages = new Set([first, last]);
  // Halaman ganjil di kanan, genap di kiri: halaman genap pertama berpasangan dengan halaman sebelumnya,
  // halaman ganjil terakhir berpasangan dengan halaman sesudahnya.
  if (first % 2 === 0 && first > 1) fullPages.add(first - 1);
  if (last % 2 === 1 && last < 604) fullPages.add(last + 1);
  const pageResults = await Promise.all([...fullPages].map((page) => (
    getJson(`${API}/verses/by_page/${page}?${WORD_QUERY}&per_page=100`)
      .then((data) => ({ page, data }))
      // Halaman pasangan hanya pelengkap: bila gagal dimuat, tempatnya dibiarkan kosong.
      .catch((error) => {
        if (page === first || page === last) throw error;
        return null;
      })
  )));
  for (const item of pageResults) {
    if (!item) continue;
    const full = new Map();
    collectPages(item.data.verses ?? [], full);
    if (full.has(item.page)) pages.set(item.page, full.get(item.page));
  }
  for (const page of pages.values()) {
    for (const words of page.lines.values()) words.sort((a, b) => (a.surah - b.surah) || (a.ayah - b.ayah) || (a.position - b.position));
  }
  return [...pages.keys()].sort((a, b) => a - b).map((number) => pages.get(number));
}

// Baris kosong di data adalah tempat judul surah dan basmalah.
function pageRows(page, surahInfo) {
  const lineNumbers = [...page.lines.keys()].sort((a, b) => a - b);
  if (page.number <= 2) {
    const rows = [{ type: 'header', surah: page.number }];
    if (page.number === 2) rows.push({ type: 'basmalah' });
    return rows.concat(lineNumbers.map((line) => ({ type: 'words', words: page.lines.get(line) })));
  }
  const rows = [];
  for (let line = 1; line <= LINES_PER_PAGE;) {
    if (page.lines.has(line)) {
      rows.push({ type: 'words', words: page.lines.get(line) });
      line += 1;
      continue;
    }
    let end = line;
    while (end < LINES_PER_PAGE && !page.lines.has(end + 1)) end += 1;
    const gap = end - line + 1;
    const nextWords = page.lines.get(end + 1);
    let surah = null;
    if (nextWords) {
      if (nextWords[0].ayah === 1) surah = nextWords[0].surah;
    } else {
      // Baris kosong di akhir halaman: judul surah berikutnya bila surah sebelumnya selesai di halaman ini.
      const lastWord = page.lines.get(line - 1)?.at(-1);
      if (lastWord && lastWord.surah < 114 && surahInfo.get(lastWord.surah)?.jumlahAyat === lastWord.ayah) surah = lastWord.surah + 1;
    }
    const fill = [];
    if (surah) {
      const needsBasmalah = surah !== 1 && surah !== 9;
      if (gap >= 2) {
        fill.push({ type: 'header', surah });
        if (needsBasmalah) fill.push({ type: 'basmalah' });
      } else if (line === 1 && nextWords && needsBasmalah) {
        fill.push({ type: 'basmalah' }); // judulnya ada di baris terakhir halaman sebelumnya
      } else {
        fill.push({ type: 'header', surah });
      }
    }
    while (fill.length < gap) fill.push({ type: 'blank' });
    rows.push(...fill.slice(0, gap));
    line = end + 1;
  }
  return rows;
}

// Bingkai judul surah: سُورَةُ + nama surah dalam kaligrafi (huruf SurahNames).
// Nama surah dalam teks biasa disimpan di aria-label untuk pembaca layar.
function surahFrame(number, name) {
  const code = String(number).padStart(3, '0');
  return `<div class="mushaf-line mushaf-surah-frame"><span class="surah-calligraphy" role="img" aria-label="سورة ${escapeHtml(name)}"><span>surah</span><span>${code}</span></span></div>`;
}

function firstWord(page) {
  const firstLine = Math.min(...page.lines.keys());
  return page.lines.get(firstLine)?.[0];
}

/**
 * options:
 *  - surahInfo: Map nomor surah -> { nama, namaLatin, jumlahAyat }
 *  - wordHtml(text): HTML teks kata (misalnya dengan warna tajwid)
 *  - endAttrs(word): atribut tombol nomor ayat (penanda bacaan terakhir), atau null jika ayat di luar surah/juz ini
 *  - lastReadKey: kunci "surah:ayat" bacaan terakhir
 *  - padStart: tambahkan halaman kosong di awal agar halaman ganjil selalu di kanan pada tampilan dua halaman
 */
export function mushafBookMarkup(pages, { surahInfo, wordHtml, endAttrs, lastReadKey, reflow = false, script = 'madinah', basmalah = BASMALAH }) {
  const padStart = pages[0]?.number % 2 === 0;
  const pageMarkup = (page) => {
    const rows = pageRows(page, surahInfo);
    const lead = firstWord(page);
    const leadName = surahTitle(surahInfo, lead?.surah);
    const itemHtml = (word) => {
      const attrs = endAttrs(word);
      const state = `${attrs ? '' : ' outside'}${word.key === lastReadKey ? ' last-read' : ''}`;
      if (word.end) {
        const digits = String(word.ayah ?? '').length >= 3 ? ' d3' : '';
        const state = `${attrs ? '' : ' outside'}${word.key === lastReadKey ? ' last-read' : ''}${digits}`;
        return attrs
          ? `<button type="button" class="mushaf-end${state}" data-key="${word.key}" ${attrs} aria-label="Tandai ayat ${word.ayah} sebagai bacaan terakhir" title="Tandai bacaan terakhir">${escapeHtml(word.text)}</button>`
          : `<span class="mushaf-end${state}" data-key="${word.key}">${escapeHtml(word.text)}</span>`;
      }
      return `<span class="mushaf-word${state}" data-key="${word.key}" data-word-position="${word.position}">${wordHtml(word.text, word)}</span>`;
    };
    const body = reflow ? flowBody(rows, itemHtml, surahInfo, basmalah) : rows.map((row) => {
      if (row.type === 'header') {
        return surahFrame(row.surah, surahTitle(surahInfo, row.surah));
      }
      if (row.type === 'basmalah') return `<div class="mushaf-line mushaf-basmalah">${escapeHtml(basmalah)}</div>`;
      if (row.type === 'blank') return '<div class="mushaf-line blank"></div>';
      return `<div class="mushaf-line">${row.words.map(itemHtml).join('')}</div>`;
    }).join('');
    return `<section class="mushaf-page${page.number <= 2 ? ' opening' : ''}" data-page="${page.number}" data-juz="${page.juz ?? ''}" aria-label="Halaman ${page.number}">
      <div class="mushaf-frame">
        <header class="mushaf-page-head" dir="rtl"><span>الجزء ${toArabicDigits(page.juz ?? '')}</span><span>${escapeHtml(leadName)}</span></header>
        <div class="mushaf-lines${reflow ? ' reflow' : ''} script-${script}" lang="ar" dir="rtl">${body}</div>
        <footer class="mushaf-page-number">${toArabicDigits(page.number)}</footer>
      </div>
    </section>`;
  };
  const placeholder = '<section class="mushaf-page placeholder" aria-hidden="true"></section>';
  // Halaman pengisi hanya tampil di layar lebar, agar setiap pasangan halaman tetap ganjil-kanan, genap-kiri.
  const padEnd = (pages.length + (padStart ? 1 : 0)) % 2 === 1;
  return `<div class="mushaf-book${reflow ? ' reflow' : ''}" dir="rtl" tabindex="0" aria-label="Halaman mushaf">${padStart ? placeholder : ''}${pages.map(pageMarkup).join('')}${padEnd ? placeholder : ''}</div>
    <div class="mushaf-nav">
      <button type="button" class="mushaf-step" data-mushaf-step="1" aria-label="Halaman berikutnya"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span>Berikutnya</span></button>
      <span class="mushaf-page-label" aria-live="polite"></span>
      <button type="button" class="mushaf-step" data-mushaf-step="-1" aria-label="Halaman sebelumnya"><span>Sebelumnya</span><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>
    </div>`;
}

// Mode huruf besar: isi halaman tetap sama, tetapi baris dibiarkan mengalir (terlipat) agar huruf bisa lebih besar.
// Kata terakhir ayat dan nomor ayatnya dibungkus agar tidak terpisah baris.
function flowBody(rows, itemHtml, surahInfo, basmalah) {
  const parts = [];
  let paragraph = [];
  const flush = () => {
    if (paragraph.length) parts.push(`<p class="mushaf-flow">${paragraph.join(' ')}</p>`);
    paragraph = [];
  };
  for (const row of rows) {
    if (row.type === 'header') {
      flush();
      parts.push(surahFrame(row.surah, surahTitle(surahInfo, row.surah)));
    } else if (row.type === 'basmalah') {
      flush();
      parts.push(`<div class="mushaf-line mushaf-basmalah">${escapeHtml(basmalah)}</div>`);
    } else if (row.type === 'words') {
      for (const word of row.words) {
        if (word.end && paragraph.length) paragraph.push(`<span class="mushaf-nowrap">${paragraph.pop()} ${itemHtml(word)}</span>`);
        else paragraph.push(itemHtml(word));
      }
    }
  }
  flush();
  return parts.join('');
}

export function isSpreadView() {
  return window.matchMedia(SPREAD_QUERY).matches;
}

// Ukuran huruf tiap halaman dihitung agar baris terpanjang pas selebar halaman, lalu setiap baris
// diratakan kanan-kiri. Di layar lebar ukuran huruf juga dibatasi agar satu halaman muat di layar.
export function fitMushafBook(book, { fitHeight = false, reflowScale = 0 } = {}) {
  const pages = [...book.querySelectorAll('.mushaf-page:not(.placeholder)')];
  if (!pages.length || !book.clientWidth) return;
  if (reflowScale) {
    // Ukuran 15 baris kira-kira selebar halaman dibagi 16; ukuran dasar itu diperbesar sesuai pilihan.
    const available = pages[0].querySelector('.mushaf-lines').clientWidth;
    const font = Math.min(56, Math.max(16, (available / 16) * reflowScale));
    pages.forEach((page) => page.style.setProperty('--mushaf-font', `${font.toFixed(2)}px`));
    fitBookHeight(book);
    return;
  }
  const probe = 20;
  for (const page of pages) {
    page.style.setProperty('--mushaf-font', `${probe}px`);
    const linesBox = page.querySelector('.mushaf-lines');
    linesBox.style.width = '';
    linesBox.querySelectorAll('.mushaf-line[style]').forEach((line) => { line.style.fontSize = ''; });
  }
  const measures = pages.map((page) => {
    const linesBox = page.querySelector('.mushaf-lines');
    const lines = [...linesBox.querySelectorAll('.mushaf-line:not(.blank):not(.mushaf-surah-frame):not(.mushaf-basmalah)')];
    const naturals = lines.map((line) => {
      let width = 0;
      for (const child of line.children) width += child.getBoundingClientRect().width;
      return width + Math.max(0, line.children.length - 1) * probe * 0.24;
    });
    return { page, linesBox, lines, naturals, available: linesBox.clientWidth, maxNatural: Math.max(1, ...naturals) };
  });
  const heightCap = fitHeight && isSpreadView()
    ? Math.max(14, (window.innerHeight - 170) / (LINES_PER_PAGE * LINE_HEIGHT_EM + 3.4))
    : Infinity;
  // Satu ukuran huruf untuk semua halaman (seperti mushaf cetak): median ukuran yang pas per halaman.
  // Baris yang lebih panjang dari halaman diperkecil sendiri sedikit agar tetap muat.
  const fits = measures
    .filter(({ page }) => !page.classList.contains('opening'))
    .map(({ available, maxNatural }) => (probe * available) / maxNatural)
    .sort((a, b) => a - b);
  const median = fits.length ? fits[Math.floor((fits.length - 1) / 2)] : Infinity;
  // Halaman pembuka (1–2) yang tampil berdampingan memakai ukuran yang sama.
  const openingFit = Math.min(...measures
    .filter(({ page }) => page.classList.contains('opening'))
    .map(({ available, maxNatural }) => (probe * available) / maxNatural));
  for (const { page, linesBox, lines, naturals, available, maxNatural } of measures) {
    const widthFit = (probe * available) / maxNatural;
    // Halaman pembuka (1–2) barisnya pendek dan rata tengah: cukup pas selebar baris terpanjangnya.
    const font = page.classList.contains('opening')
      ? Math.max(12, Math.min(openingFit * 0.96, available / 13, heightCap))
      : Math.max(12, Math.min(median, widthFit * 1.25, available / 12, heightCap));
    page.style.setProperty('--mushaf-font', `${font.toFixed(2)}px`);
    const needed = (maxNatural * font) / probe;
    if (needed < available * 0.94 && !page.classList.contains('opening')) linesBox.style.width = `${Math.ceil(needed / 0.97)}px`;
    lines.forEach((line, index) => {
      const width = (naturals[index] * font) / probe;
      line.style.fontSize = width > available ? `${((font * available) / width).toFixed(2)}px` : '';
      line.classList.toggle('short', naturals[index] / maxNatural < 0.62);
    });
  }
}

// Halaman yang tingginya berbeda-beda (mode huruf besar): tinggi buku mengikuti halaman yang sedang tampil,
// supaya tidak ada ruang kosong di bawah halaman pendek.
export function fitBookHeight(book) {
  if (!book.classList.contains('reflow')) {
    book.style.height = '';
    return;
  }
  const shown = visiblePages(book);
  if (shown.length) book.style.height = `${Math.max(...shown.map((page) => page.scrollHeight))}px`;
}

function pageList(book) {
  // Di HP halaman pengisi disembunyikan, jadi tidak ikut dihitung.
  return [...book.querySelectorAll(isSpreadView() ? '.mushaf-page' : '.mushaf-page:not(.placeholder)')];
}

function pageWidth(book) {
  return book.querySelector('.mushaf-page')?.getBoundingClientRect().width || book.clientWidth;
}

// Indeks halaman (termasuk halaman kosong pengisi) yang sedang tampil paling kanan.
export function visiblePageIndex(book) {
  return Math.round(Math.abs(book.scrollLeft) / pageWidth(book));
}

export function visiblePages(book) {
  const pages = pageList(book);
  const index = visiblePageIndex(book);
  return pages.slice(index, index + (isSpreadView() ? 2 : 1)).filter((page) => !page.classList.contains('placeholder'));
}

export function scrollBookToPage(book, page, smooth = false) {
  const pages = pageList(book);
  let index = pages.indexOf(page);
  if (index < 0) return;
  if (isSpreadView()) index -= index % 2;
  // Arah kanan-ke-kiri: posisi gulir bernilai negatif di peramban modern.
  book.scrollTo({ left: -index * pageWidth(book), behavior: smooth ? 'smooth' : 'auto' });
}

export function stepBook(book, direction) {
  const step = isSpreadView() ? 2 : 1;
  const pages = pageList(book);
  const target = Math.max(0, Math.min(pages.length - 1, visiblePageIndex(book) + direction * step));
  scrollBookToPage(book, pages[target], true);
}
