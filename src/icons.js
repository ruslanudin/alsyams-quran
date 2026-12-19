// Ikon SVG sederhana (garis 2px, mengikuti warna teks) agar tampil sama di semua HP.
const PATHS = {
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  play: '<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l11-6.8a.8.8 0 0 0 0-1.4l-11-6.8A.8.8 0 0 0 8 5.2z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" stroke="none"/>',
  prev: '<path d="M19 5.5v13a.8.8 0 0 1-1.25.66L9 12.66a.8.8 0 0 1 0-1.32l8.75-6.5A.8.8 0 0 1 19 5.5z" fill="currentColor" stroke="none"/><path d="M5.5 5v14"/>',
  next: '<path d="M5 5.5v13a.8.8 0 0 0 1.25.66L15 12.66a.8.8 0 0 0 0-1.32l-8.75-6.5A.8.8 0 0 0 5 5.5z" fill="currentColor" stroke="none"/><path d="M18.5 5v14"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  bookmarkFilled: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" fill="currentColor"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M16 6l-4-4-4 4M12 2v13"/>',
  chevronDown: '<path d="M6 9l6 6 6-6"/>',
  chevronLeft: '<path d="M15 18l-6-6 6-6"/>',
  chevronRight: '<path d="M9 18l6-6-6-6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35"/>',
  arrowUpRight: '<path d="M7 17L17 7M7 7h10v10"/>',
  close: '<path d="M18 6L6 18M6 6l12 12"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22"/>',
  droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  repeat: '<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M17 8l-5-5-5 5M12 3v12"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  shareIos: '<path d="M8 8H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-2"/><path d="M12 3v12M8 7l4-4 4 4"/>',
  plusSquare: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/>',
  dots: '<circle cx="12" cy="5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 21l2-5.6A8.4 8.4 0 1 1 21 11.5z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  heartFilled: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" fill="currentColor"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  checklist: '<path d="M3.5 6.5l1.6 1.6L8 5.2M3.5 12.5l1.6 1.6L8 11.2M3.5 18.5l1.6 1.6L8 17.2M11.5 7h9M11.5 13h9M11.5 19h9"/>',
  printer: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/>',
  minus: '<path d="M5 12h14"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  flame: '<path d="M12 22c4.4 0 7-3 7-6.8 0-3.2-2-5.6-3.6-7.4-.4 1.8-1.3 3-2.6 3.6.3-3.4-1.3-6.6-4.3-8.4.3 3-1.2 5.2-2.7 7C4.5 11.6 5 13.6 5 15.2 5 19 7.6 22 12 22z"/>',
  mapPin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0"/>',
  star: '<path d="M12 3l1.9 5.6 5.6 1.9-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9z"/>',
  dawn: '<path d="M17 18a5 5 0 0 0-10 0M12 9V7M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42M23 22H1"/>',
  sunrise: '<path d="M17 18a5 5 0 0 0-10 0M12 2v7M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42M23 22H1M8 6l4-4 4 4"/>',
  sunset: '<path d="M17 18a5 5 0 0 0-10 0M12 9V2M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42M23 22H1M16 5l-4 4-4-4"/>',
  sunDim: '<circle cx="12" cy="12" r="4"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21"/>',
  home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  layers: '<path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
};

export function icon(name, label = '') {
  const a11y = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg class="icon icon-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${a11y}>${PATHS[name] ?? ''}</svg>`;
}

// Lambang aplikasi: bintang segi delapan emas bersinar (Asy-Syams = matahari) dengan huruf ش.
export const BRAND_MARK = `<svg class="brand-mark" viewBox="0 0 512 512" aria-hidden="true"><defs><radialGradient id="brand-bg" cx="50%" cy="40%" r="75%"><stop offset="0" stop-color="#2f7059"/><stop offset="1" stop-color="#18463a"/></radialGradient></defs><rect width="512" height="512" rx="112" fill="url(#brand-bg)"/><g fill="#ddb766" opacity=".9"><polygon points="390.7,301.0 455.6,338.7 383.1,319.4"/><polygon points="319.4,383.1 338.7,455.6 301.0,390.7"/><polygon points="211.0,390.7 173.3,455.6 192.6,383.1"/><polygon points="128.9,319.4 56.4,338.7 121.3,301.0"/><polygon points="121.3,211.0 56.4,173.3 128.9,192.6"/><polygon points="192.6,128.9 173.3,56.4 211.0,121.3"/><polygon points="301.0,121.3 338.7,56.4 319.4,128.9"/><polygon points="383.1,192.6 455.6,173.3 390.7,211.0"/></g>
<g fill="#2a6a54" stroke="#ddb766" stroke-width="10" stroke-linejoin="round"><rect x="130" y="130" width="252" height="252" rx="10"/><rect x="130" y="130" width="252" height="252" rx="10" transform="rotate(45 256 256)"/></g>
<rect x="135" y="135" width="242" height="242" rx="7" fill="#2a6a54"/><rect x="135" y="135" width="242" height="242" rx="7" fill="#2a6a54" transform="rotate(45 256 256)"/>
<circle cx="256" cy="256" r="104" fill="none" stroke="#ddb766" stroke-width="3.5" opacity=".75"/>
<path fill="#f8f2df" transform="translate(256 262) scale(0.07874 -0.07874) translate(-979.5 -51.5)" d="M1314 1004H1319Q1480 885 1482 879V859Q1418 761 1376 721H1363Q1265 786 1218 841Q1273 944 1314 1004ZM1542 815Q1710 703 1710 698V695Q1633 535 1597 535Q1488 617 1430 646Q1400 646 1348 555Q1321 514 1286 484L1132 583Q1132 606 1233 748Q1246 748 1392 659Q1456 659 1477 721Q1529 806 1542 815ZM1826 381H1835Q1852 381 1860 279V271Q1860 181 1757 -29Q1734 -52 1719 -52Q1587 -52 1485 15Q1467 15 1396 -63Q1272 -112 1185 -112V-156Q1185 -280 1146 -454Q1135 -549 1062 -652Q805 -901 529 -901H527Q183 -901 107 -598Q107 -592 99 -536Q99 -323 228 -130Q234 -130 234 -136L190 -299Q177 -357 177 -390Q177 -546 330 -647Q408 -699 542 -699H572Q832 -699 1065 -486Q1088 -457 1101 -377V-343Q1101 -156 948 34Q948 54 942 54Q987 202 1015 232Q1103 96 1198 96Q1198 92 1236 92H1286Q1372 92 1459 145Q1472 163 1540 322H1550Q1560 322 1566 298Q1555 238 1555 217V202Q1583 176 1660 155Q1690 144 1724 144H1776V155Q1776 158 1768 197Q1768 215 1826 381Z"/></svg>`;
