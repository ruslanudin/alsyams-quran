// Warna tajwid akurat dari data Quran.com (text_uthmani_tajweed: tiap hukum ditandai manual), dipindahkan
// huruf demi huruf ke teks yang sedang ditampilkan (Kemenag atau Madinah) dengan pencocokan kerangka huruf.

// Hukum tajwid: keluarga (untuk warna & mode fokus), nama, dan penjelasan singkat.
export const TAJWEED_RULES = {
  ikhafa: { fam: 'nun', name: 'Ikhfa haqiqi', desc: 'Nun mati atau tanwin bertemu salah satu dari 15 huruf ikhfa. Dibaca samar disertai dengung ± 2 harakat.' },
  idgham_ghunnah: { fam: 'nun', name: 'Idgham bighunnah', desc: 'Nun mati atau tanwin bertemu ي ن م و. Dilebur ke huruf berikutnya disertai dengung.' },
  idgham_wo_ghunnah: { fam: 'nun', name: 'Idgham bilaghunnah', desc: 'Nun mati atau tanwin bertemu ل atau ر. Dilebur ke huruf berikutnya tanpa dengung.' },
  iqlab: { fam: 'nun', name: 'Iqlab', desc: 'Nun mati atau tanwin bertemu ب. Bunyi nun berubah menjadi mim, disertai dengung.' },
  ikhafa_shafawi: { fam: 'mim', name: 'Ikhfa syafawi', desc: 'Mim mati bertemu ب. Dibaca samar di bibir disertai dengung.' },
  idgham_shafawi: { fam: 'mim', name: 'Idgham mimi', desc: 'Mim mati bertemu م. Dilebur menjadi satu mim bertasydid disertai dengung.' },
  ghunnah: { fam: 'ghunnah', name: 'Ghunnah musyaddadah', desc: 'Nun atau mim bertasydid. Wajib didengungkan ± 2 harakat.' },
  madda_normal: { fam: 'mad', name: "Mad thabi'i", desc: 'Mad asli tanpa sebab hamzah atau sukun. Dibaca panjang 2 harakat.' },
  madda_permissible: { fam: 'mad', name: "Mad jaiz munfashil / 'aridh lissukun", desc: 'Mad bertemu hamzah di kata berikutnya, atau diwaqafkan di akhir bacaan. Boleh dibaca 2, 4, atau 6 harakat.' },
  madda_obligatory: { fam: 'mad', name: 'Mad wajib muttashil', desc: 'Huruf mad bertemu hamzah dalam satu kata. Wajib dibaca panjang 4–5 harakat.' },
  madda_necessary: { fam: 'mad', name: 'Mad lazim', desc: 'Huruf mad bertemu sukun atau tasydid asli. Dibaca panjang 6 harakat.' },
  qalaqah: { fam: 'qalqalah', name: 'Qalqalah', desc: 'Huruf ق ط ب ج د yang bersukun atau diwaqafkan. Dibaca memantul.' },
  idgham_mutajanisayn: { fam: 'idgham', name: 'Idgham mutajanisain', desc: 'Dua huruf yang sama makhrajnya tetapi berbeda sifat bertemu. Huruf pertama dilebur ke huruf kedua.' },
  idgham_mutaqaribayn: { fam: 'idgham', name: 'Idgham mutaqaribain', desc: 'Dua huruf yang makhraj dan sifatnya berdekatan bertemu. Huruf pertama dilebur ke huruf kedua.' },
  ham_wasl: { fam: 'silent', name: 'Hamzah washal', desc: 'Dibaca hanya saat memulai bacaan dari kata ini; tidak dibaca bila disambung dengan kata sebelumnya.' },
  laam_shamsiyah: { fam: 'silent', name: 'Lam syamsiyah', desc: 'Lam pada al- tidak dibaca; langsung masuk ke huruf syamsiyah yang bertasydid.' },
  slnt: { fam: 'silent', name: 'Huruf tidak dibaca', desc: 'Huruf ditulis tetapi tidak dibaca (misalnya alif setelah wawu jamak).' },
};

export const TAJWEED_FAMILIES = [
  ['nun', 'Nun mati & tanwin'],
  ['mim', 'Mim mati'],
  ['ghunnah', 'Ghunnah'],
  ['mad', 'Mad'],
  ['qalqalah', 'Qalqalah'],
  ['idgham', 'Idgham lain'],
  ['silent', 'Tidak dibaca'],
];

// Kelas dari pewarna otomatis lama (cadangan) → hukum yang sama.
export const LEGACY_CLASS = {
  ikhf: 'ikhafa', idgh_ghn: 'idgham_ghunnah', idgh_w_ghn: 'idgham_wo_ghunnah', iqlb: 'iqlab', ikhf_shfw: 'ikhafa_shafawi',
  idghm_shfw: 'idgham_shafawi', ghn: 'ghunnah', madda_normal: 'madda_normal', madda_permissible: 'madda_permissible',
  madda_obligatory: 'madda_obligatory', madda_necessary: 'madda_necessary', qlq: 'qalaqah', ham_wasl: 'ham_wasl', slnt: 'laam_shamsiyah', idgh_mus: 'idgham_mutajanisayn',
};

export function ruleSpanOpen(rule) {
  const info = TAJWEED_RULES[rule];
  return `<span class="tj tj-${rule} fam-${info.fam}" data-tj="${rule}">`;
}

// Mengganti kelas pewarna lama dengan kelas hukum baru (warna, keluarga, dan ketuk-untuk-penjelasan).
export function upgradeLegacyHtml(html) {
  return html.replace(/<span class="([a-z_]+)">/g, (match, cls) => (LEGACY_CLASS[cls] ? ruleSpanOpen(LEGACY_CLASS[cls]) : match));
}

/* ---------- Kerangka huruf untuk pencocokan ---------- */

const LETTER_MAP = {
  'ٱ': 'ا', 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٲ': 'ا', 'ٳ': 'ا', 'ٰ': 'ا', 'ى': 'ي', 'ۦ': 'ي', 'ۧ': 'ي', 'ئ': 'ي', 'ۥ': 'و', 'ؤ': 'و', 'ة': 'ه', 'ک': 'ك', 'ی': 'ي',
};

// "Huruf" untuk pencocokan: huruf Arab dasar, ditambah alif kecil (ٰ) dan wawu/ya kecil yang menandai mad.
export function tokenOf(char) {
  const code = char.codePointAt(0);
  if (char === 'ٰ' || char === 'ۥ' || char === 'ۦ' || char === 'ۧ') return LETTER_MAP[char];
  if ((code >= 0x621 && code <= 0x64A) || (code >= 0x671 && code <= 0x6D3)) return LETTER_MAP[char] ?? char;
  return null;
}

/* ---------- Data Quran.com: teks bertanda → huruf + hukum, per kata ---------- */

// Mengubah HTML bertanda menjadi daftar kata; tiap kata = daftar { t: huruf kerangka, rule }.
export function parseTajweedVerse(html) {
  const words = [[]];
  const pattern = /<tajweed class=([a-z_]+)>(.*?)<\/tajweed>|<span class=end>.*?<\/span>|([\s\S])/g;
  const push = (char, rule) => {
    if (/\s/.test(char)) {
      if (words.at(-1).length) words.push([]);
      return;
    }
    const token = tokenOf(char);
    const word = words.at(-1);
    if (token) word.push({ t: token, rule });
  };
  let match;
  while ((match = pattern.exec(html))) {
    if (match[1]) {
      const rule = TAJWEED_RULES[match[1]] ? match[1] : null;
      const inner = match[2];
      const hasLetter = [...inner].some((char) => tokenOf(char));
      if (!hasLetter && rule) {
        // Hanya harakat/tanda (mis. tanwin): hukum melekat pada huruf pembawanya.
        const word = words.at(-1);
        if (word.length) word.at(-1).rule = rule;
        continue;
      }
      for (const char of inner) push(char, rule);
    } else if (match[3]) {
      push(match[3], null);
    }
  }
  return words.filter((word) => word.length);
}

/* ---------- Pemindahan hukum ke teks yang ditampilkan ---------- */

// Pencocokan urutan huruf (LCS) antara kata data dan kata tampilan.
function alignLabels(source, target) {
  const n = source.length;
  const m = target.length;
  const table = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      table[i][j] = source[i].t === target[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const labels = new Array(m).fill(null);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (source[i].t === target[j]) { labels[j] = source[i].rule; i += 1; j += 1; } else if (table[i + 1][j] >= table[i][j + 1]) i += 1; else j += 1;
  }
  return { labels, matched: table[0][0] };
}

// Memecah kata tampilan menjadi satuan: huruf (atau alif/wawu/ya kecil) beserta harakat sesudahnya.
function unitsOf(word) {
  const units = [];
  for (const char of word) {
    const token = tokenOf(char);
    if (token || !units.length) units.push({ text: char, token });
    else units.at(-1).text += char;
  }
  return units;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

// HTML satu kata tampilan dengan warna hukum dari kata data. null bila kecocokan terlalu rendah.
export function colorWord(displayWord, sourceWord) {
  const units = unitsOf(displayWord);
  const tokens = units.filter((unit) => unit.token);
  if (!sourceWord || !tokens.length) return null;
  const { labels, matched } = alignLabels(sourceWord, tokens.map((unit) => unit.token));
  if (matched < Math.min(tokens.length, sourceWord.length) * 0.6) return null;
  let k = 0;
  let html = '';
  let open = null;
  for (const unit of units) {
    const rule = unit.token ? labels[k++] : open;
    if (rule !== open) {
      if (open) html += '</span>';
      if (rule) html += ruleSpanOpen(rule);
      open = rule;
    }
    html += escapeHtml(unit.text);
  }
  if (open) html += '</span>';
  return html;
}

// HTML satu ayat utuh: per kata bila jumlah kata sama; bila berbeda, seluruh ayat dicocokkan sekaligus.
export function colorVerseText(displayWords, sourceWords) {
  if (!sourceWords) return null;
  const parts = colorVerseWords(displayWords, sourceWords);
  if (parts) return parts.join(' ');
  return colorWord(displayWords.join(' '), sourceWords.flat());
}

// Warnai seluruh ayat: kata tampilan ke-n dicocokkan dengan kata data ke-n. null bila jumlah kata berbeda.
export function colorVerseWords(displayWords, sourceWords) {
  if (!sourceWords || displayWords.length !== sourceWords.length) return null;
  const parts = [];
  for (let index = 0; index < displayWords.length; index += 1) {
    const html = colorWord(displayWords[index], sourceWords[index]);
    if (html === null) return null;
    parts.push(html);
  }
  return parts;
}
