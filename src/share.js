// Membuat gambar ayat (1080×1350, pas untuk WhatsApp/Instagram) lalu membagikan atau mengunduhnya.
const WIDTH = 1080;
const HEIGHT = 1350;
const PADDING = 96;
const TEXT_TOP = 190;
const TEXT_BOTTOM = 1110;

// Huruf Al-Qur'an mengikuti pilihan tulisan (Kemenag RI / Madinah) di pengaturan.
function quranFont() {
  return getComputedStyle(document.documentElement).getPropertyValue('--quran-font').trim() || '"Amiri Quran", serif';
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function layout(ctx, arabic, translation) {
  const maxWidth = WIDTH - PADDING * 2;
  const available = TEXT_BOTTOM - TEXT_TOP;
  for (let arabicSize = 96; arabicSize >= 30; arabicSize -= 4) {
    const translationSize = Math.max(24, Math.round(arabicSize * 0.46));
    ctx.font = `${arabicSize}px ${quranFont()}`;
    const arabicLines = wrapLines(ctx, arabic, maxWidth);
    const arabicLineHeight = arabicSize * 1.95;
    ctx.font = `${translationSize}px "DM Sans", sans-serif`;
    const translationLines = translation ? wrapLines(ctx, translation, maxWidth - 40) : [];
    const translationLineHeight = translationSize * 1.55;
    const gap = translation ? 64 : 0;
    const total = arabicLines.length * arabicLineHeight + gap + translationLines.length * translationLineHeight;
    if (total <= available || arabicSize === 30) {
      // Ayat sangat panjang: potong terjemahan agar tetap muat, teks Arab selalu utuh.
      const room = available - arabicLines.length * arabicLineHeight - gap;
      const maxTranslationLines = Math.max(0, Math.floor(room / translationLineHeight));
      let shownTranslation = translationLines;
      if (translationLines.length > maxTranslationLines) {
        shownTranslation = translationLines.slice(0, maxTranslationLines);
        if (shownTranslation.length) shownTranslation[shownTranslation.length - 1] += ' …';
      }
      return { arabicSize, arabicLines, arabicLineHeight, translationSize, translationLines: shownTranslation, translationLineHeight, gap: shownTranslation.length ? gap : 0 };
    }
  }
  return null;
}

// Apakah teks Arab dan terjemahan muat utuh di gambar (tanpa terjemahan dipotong)?
// Dipakai untuk hadis: tombol gambar hanya ditawarkan bila hasilnya tetap enak dibaca.
export function textImageFits(arabic, translation) {
  const ctx = document.createElement('canvas').getContext('2d');
  const maxWidth = WIDTH - PADDING * 2;
  const available = TEXT_BOTTOM - TEXT_TOP;
  for (let arabicSize = 96; arabicSize >= 30; arabicSize -= 4) {
    const translationSize = Math.max(24, Math.round(arabicSize * 0.46));
    ctx.font = `${arabicSize}px ${quranFont()}`;
    const arabicHeight = wrapLines(ctx, arabic, maxWidth).length * arabicSize * 1.95;
    ctx.font = `${translationSize}px "DM Sans", sans-serif`;
    const translationHeight = translation ? wrapLines(ctx, translation, maxWidth - 40).length * translationSize * 1.55 + 64 : 0;
    if (arabicHeight + translationHeight <= available) return true;
  }
  return false;
}

async function renderAyahImage({ arabic, translation, reference }) {
  if (document.fonts?.load) {
    await Promise.all([
      document.fonts.load(`64px ${quranFont()}`, arabic),
      document.fonts.load('32px "DM Sans"'),
      document.fonts.load('700 32px "Manrope"'),
    ]).catch(() => {});
  }
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');

  // Latar hijau dengan ornamen lingkaran tipis.
  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, '#1f5140');
  gradient.addColorStop(1, '#163a2e');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = 'rgba(211, 230, 109, 0.16)';
  ctx.lineWidth = 2;
  for (const radius of [260, 320, 380]) {
    ctx.beginPath();
    ctx.arc(WIDTH - 40, 40, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(246, 247, 242, 0.18)';
  ctx.strokeRect(40, 40, WIDTH - 80, HEIGHT - 80);

  const result = layout(ctx, arabic, translation);
  const blockHeight = result.arabicLines.length * result.arabicLineHeight + result.gap
    + result.translationLines.length * result.translationLineHeight;
  let y = TEXT_TOP + Math.max(0, (TEXT_BOTTOM - TEXT_TOP - blockHeight) / 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f6f7f2';
  ctx.direction = 'rtl';
  ctx.font = `${result.arabicSize}px ${quranFont()}`;
  for (const line of result.arabicLines) {
    ctx.fillText(line, WIDTH / 2, y + result.arabicLineHeight / 2);
    y += result.arabicLineHeight;
  }
  ctx.direction = 'ltr';
  if (result.translationLines.length) {
    y += result.gap / 2;
    ctx.fillStyle = 'rgba(211, 230, 109, 0.7)';
    ctx.fillRect(WIDTH / 2 - 40, y - 2, 80, 3);
    y += result.gap / 2;
    ctx.fillStyle = '#dbe7dc';
    ctx.font = `${result.translationSize}px "DM Sans", sans-serif`;
    for (const line of result.translationLines) {
      ctx.fillText(line, WIDTH / 2, y + result.translationLineHeight / 2);
      y += result.translationLineHeight;
    }
  }

  // Rujukan ayat dan merek di bagian bawah.
  ctx.fillStyle = '#d3e66d';
  ctx.font = '700 34px "Manrope", sans-serif';
  ctx.fillText(reference, WIDTH / 2, 1190);
  ctx.fillStyle = 'rgba(246, 247, 242, 0.75)';
  ctx.font = '26px "DM Sans", sans-serif';
  ctx.fillText('Alsyams Qur\'an', WIDTH / 2, 1245);

  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Gambar gagal dibuat.'))), 'image/png'));
}

export async function shareAyahImage({ arabic, translation, surahName, surahNumber, ayahNumber }) {
  const reference = `QS. ${surahName} (${surahNumber}): ${ayahNumber}`;
  return shareTextImage({ arabic, translation, reference, fileName: `QS-${surahNumber}-${ayahNumber}.png` });
}

// Gambar berbagi umum (dipakai juga untuk Asmaul Husna): teks Arab, terjemahan, dan rujukan di bawah.
export async function shareTextImage({ arabic, translation, reference, fileName }) {
  const blob = await renderAyahImage({ arabic, translation, reference });
  const file = typeof File === 'function' ? new File([blob], fileName, { type: 'image/png' }) : null;
  if (file && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: reference, text: `${reference} — Alsyams Qur'an` });
      return 'shared';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
