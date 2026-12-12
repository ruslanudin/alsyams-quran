// Progres tilawah: target halaman per hari, hari beruntun, dan progres khatam (per juz).
// Ayat dihitung terbaca saat digulir melewati (mode Baca) atau halamannya dibuka ≥ 6 detik (mode Mushaf).
// Semua data tersimpan di perangkat (localStorage).

export const SURAH_AYAH_COUNTS = [7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6];
const PAGE_STARTS = [0,7,12,23,31,36,44,55,64,68,76,83,90,95,100,108,112,119,126,133,141,148,152,160,170,176,183,188,193,197,203,209,217,222,226,231,237,240,244,252,255,259,263,266,271,276,281,288,289,293,302,308,315,322,330,338,345,354,363,370,376,384,393,401,408,414,425,433,441,446,450,458,466,473,479,487,493,499,504,507,512,516,519,526,530,537,544,552,558,567,572,579,584,587,594,598,606,614,620,627,633,640,647,655,663,668,671,674,678,682,686,692,700,705,710,714,719,726,733,739,745,751,758,764,772,777,782,789,797,807,816,824,833,841,848,857,862,870,879,883,890,899,907,913,920,926,931,935,940,946,954,965,976,984,991,997,1005,1011,1021,1027,1035,1041,1049,1058,1074,1084,1091,1097,1103,1109,1113,1117,1124,1132,1141,1149,1160,1168,1176,1185,1193,1200,1205,1212,1221,1229,1235,1241,1248,1255,1261,1266,1271,1275,1282,1289,1296,1303,1307,1314,1321,1328,1334,1341,1346,1352,1357,1364,1370,1378,1384,1389,1397,1406,1417,1425,1434,1442,1452,1461,1470,1478,1485,1492,1501,1510,1518,1526,1535,1544,1554,1561,1570,1581,1590,1600,1610,1618,1626,1633,1639,1648,1659,1665,1674,1682,1691,1699,1707,1712,1720,1725,1735,1741,1749,1755,1760,1768,1774,1783,1792,1802,1817,1833,1853,1872,1892,1907,1915,1927,1935,1943,1955,1965,1973,1980,1988,1994,2003,2011,2019,2029,2036,2046,2056,2067,2078,2087,2095,2104,2115,2125,2133,2144,2155,2160,2167,2174,2185,2193,2201,2214,2223,2237,2250,2261,2275,2288,2301,2314,2326,2345,2360,2385,2399,2412,2424,2435,2446,2461,2473,2483,2493,2507,2518,2527,2540,2555,2564,2573,2584,2595,2600,2610,2618,2625,2633,2641,2650,2659,2667,2673,2690,2700,2715,2732,2747,2762,2777,2791,2801,2811,2818,2822,2827,2834,2844,2849,2852,2857,2866,2875,2887,2898,2910,2922,2932,2951,2971,2992,3015,3043,3068,3091,3115,3138,3159,3172,3181,3194,3203,3214,3222,3235,3247,3257,3265,3273,3280,3287,3295,3302,3311,3322,3329,3336,3346,3354,3363,3370,3378,3385,3392,3403,3414,3424,3433,3441,3450,3459,3469,3480,3488,3497,3503,3514,3523,3533,3539,3548,3555,3563,3568,3576,3583,3587,3595,3606,3613,3620,3628,3637,3645,3654,3663,3671,3678,3690,3698,3704,3717,3732,3745,3759,3775,3788,3812,3839,3864,3890,3914,3941,3970,3986,3996,4012,4031,4053,4063,4068,4079,4089,4098,4105,4114,4125,4132,4140,4149,4158,4166,4173,4182,4191,4199,4210,4218,4229,4238,4247,4256,4264,4272,4282,4287,4294,4303,4316,4323,4335,4347,4358,4372,4385,4398,4414,4432,4453,4473,4486,4495,4505,4515,4524,4530,4538,4545,4556,4564,4574,4583,4592,4598,4606,4611,4616,4623,4630,4645,4665,4681,4705,4726,4749,4766,4784,4810,4828,4852,4873,4895,4917,4941,4968,4995,5029,5055,5078,5086,5093,5099,5104,5110,5115,5125,5129,5135,5142,5150,5155,5161,5168,5177,5185,5192,5199,5208,5217,5222,5229,5236,5241,5253,5267,5286,5313,5331,5357,5385,5414,5429,5447,5460,5475,5494,5512,5542,5570,5596,5616,5641,5672,5702,5727,5758,5800,5829,5854,5882,5909,5931,5963,5993,6016,6043,6072,6098,6125,6137,6155,6176,6193,6207,6221];
export const JUZ_STARTS = [0,148,259,385,516,640,750,899,1041,1200,1327,1478,1648,1802,2029,2214,2483,2673,2875,3214,3385,3563,3732,4089,4264,4510,4705,5104,5241,5672];

const KEY = 'nurquran-progress';
const TOTAL = 6236;
export const TARGET_OPTIONS = [[1, '1 hal'], [2, '2 hal'], [5, '5 hal'], [10, '10 hal'], [20, '1 juz']];
const PREFIX = SURAH_AYAH_COUNTS.reduce((list, count) => { list.push(list.at(-1) + count); return list; }, [0]);

export function globalIndex(surah, ayah) {
  return PREFIX[surah - 1] + ayah - 1;
}

function findStart(starts, index) {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (starts[middle] <= index) low = middle; else high = middle - 1;
  }
  return low;
}

function pageWeight(index) {
  const page = findStart(PAGE_STARTS, index);
  return 1 / ((PAGE_STARTS[page + 1] ?? TOTAL) - PAGE_STARTS[page]);
}

function dateKey(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function encodeBits(bits) {
  let text = '';
  bits.forEach((byte) => { text += String.fromCharCode(byte); });
  return btoa(text);
}

function decodeBits(value) {
  const bits = new Uint8Array(Math.ceil(TOTAL / 8));
  try {
    const text = atob(value || '');
    for (let i = 0; i < Math.min(text.length, bits.length); i += 1) bits[i] = text.charCodeAt(i);
  } catch { /* data rusak: mulai dari kosong */ }
  return bits;
}

const hasBit = (bits, index) => (bits[index >> 3] >> (index & 7)) & 1;

function read() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch { data = null; }
  data = data && typeof data === 'object' ? data : {};
  data.target = TARGET_OPTIONS.some(([value]) => value === data.target) ? data.target : 2;
  data.days = data.days && typeof data.days === 'object' ? data.days : {};
  data.khatam = Number(data.khatam) || 0;
  data.cycleStart ||= dateKey();
  const today = dateKey();
  if (!data.today || data.today.date !== today || !Array.isArray(data.today.idx)) data.today = { date: today, idx: [] };
  return data;
}

function write(data) {
  const keys = Object.keys(data.days).sort();
  keys.slice(0, Math.max(0, keys.length - 120)).forEach((key) => delete data.days[key]);
  localStorage.setItem(KEY, JSON.stringify(data));
}

// Mencatat ayat terbaca: [[surah, ayah], ...]. Mengembalikan apakah target harian / khatam baru tercapai.
export function markAyahsRead(list) {
  if (!list.length) return { reachedTarget: false, completedKhatam: false };
  const data = read();
  const bits = decodeBits(data.bits);
  const todaySet = new Set(data.today.idx);
  const before = data.days[data.today.date] ?? 0;
  const wasComplete = countBits(bits) >= TOTAL;
  let pages = before;
  let changed = false;
  for (const [surah, ayah] of list) {
    if (!(surah >= 1 && surah <= 114 && ayah >= 1 && ayah <= SURAH_AYAH_COUNTS[surah - 1])) continue;
    const index = globalIndex(surah, ayah);
    if (!hasBit(bits, index)) { bits[index >> 3] |= 1 << (index & 7); changed = true; }
    if (todaySet.has(index)) continue;
    todaySet.add(index);
    pages += pageWeight(index);
    changed = true;
  }
  if (!changed) return { reachedTarget: false, completedKhatam: false };
  // Dibulatkan sebelum dibandingkan: 1 + 0,2 × 5 dihitung komputer sebagai 1,9999…, bukan 2.
  const total = Math.round(pages * 1000) / 1000;
  data.today.idx = [...todaySet];
  data.days[data.today.date] = total;
  data.bits = encodeBits(bits);
  write(data);
  return {
    reachedTarget: before < data.target && total >= data.target,
    completedKhatam: !wasComplete && countBits(bits) >= TOTAL,
  };
}

function countBits(bits) {
  let count = 0;
  for (let i = 0; i < TOTAL; i += 1) count += hasBit(bits, i);
  return count;
}

export function setDailyTarget(pages) {
  const data = read();
  if (!TARGET_OPTIONS.some(([value]) => value === pages)) return;
  data.target = pages;
  write(data);
}

export function startNewKhatam() {
  const data = read();
  if (countBits(decodeBits(data.bits)) >= TOTAL) data.khatam += 1;
  data.bits = '';
  data.cycleStart = dateKey();
  write(data);
}

export function progressSummary() {
  const data = read();
  const bits = decodeBits(data.bits);
  const todayPages = data.days[data.today.date] ?? 0;
  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const week = [];
  for (let back = 6; back >= 0; back -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - back);
    const key = dateKey(date);
    week.push({ key, label: back ? dayNames[date.getDay()] : 'Hari ini', pages: data.days[key] ?? 0 });
  }
  let streak = 0;
  const cursor = new Date();
  if ((data.days[dateKey(cursor)] ?? 0) < data.target) cursor.setDate(cursor.getDate() - 1);
  while ((data.days[dateKey(cursor)] ?? 0) >= data.target) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const juz = JUZ_STARTS.map((start, index) => {
    const end = JUZ_STARTS[index + 1] ?? TOTAL;
    let read = 0;
    for (let i = start; i < end; i += 1) read += hasBit(bits, i);
    return read / (end - start);
  });
  const khatamAyat = countBits(bits);
  return {
    target: data.target,
    todayPages,
    todayAyat: data.today.idx.length,
    streak,
    week,
    juz,
    khatamAyat,
    khatamPercent: khatamAyat / TOTAL,
    khatamCount: data.khatam,
    cycleStart: data.cycleStart,
  };
}
