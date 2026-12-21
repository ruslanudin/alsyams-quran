import { describe, expect, it } from 'vitest';
import {
  ITEMS, MUTABAAH_KEY, activeItems, addCustomItem, applyRole, changedAfterParaf, clearParaf, dayScore, daysBetween,
  defaultState, loadState, mutabaahDataLine, normalizeState, removeCustomItem, saveState, setItemEnabled, setParaf,
  setTarget, setValue, setWeekNote, shareText, streak, summarize, valueOf, weekStart, profileFields, profileLine, needsReminder, nextNotifyTime, shouldNotify,
} from '../src/mutabaah.js';
import { summarizeData } from '../src/backup.js';

const santri = () => applyRole(defaultState(), 'santri');

describe('mutabaah: susunan dan peran', () => {
  it('susunan bawaan sama dengan lembar cetak: 17 amalan dalam 5 kelompok', () => {
    expect(ITEMS).toHaveLength(17);
    expect(new Set(ITEMS.map((item) => item.id)).size).toBe(17);
    expect(new Set(ITEMS.map((item) => item.group))).toEqual(new Set(['shalat', 'quran', 'sunnah', 'adab', 'belajar']));
  });

  it('santri memakai semua amalan dan paraf orang tua; umum tanpa paraf', () => {
    const s = santri();
    expect(activeItems(s)).toHaveLength(17);
    expect(s.paraf).toMatchObject({ enabled: true, label: 'Orang tua / wali' });
    const u = applyRole(defaultState(), 'umum');
    expect(u.paraf.enabled).toBe(false);
    expect(activeItems(u).some((item) => item.id === 'bantu-rumah')).toBe(false);
  });

  it('mengganti peran tidak menghapus catatan harian', () => {
    const s = setValue(santri(), '2026-12-21', 'tilawah', 4);
    expect(valueOf(applyRole(s, 'asatidz'), '2026-12-21', 'tilawah')).toBe(4);
  });
});

describe('mutabaah: isian harian', () => {
  it('nilai dibatasi sesuai jenis amalan', () => {
    let s = santri();
    s = setValue(s, '2026-12-21', 'fardhu-waktu', 9);
    s = setValue(s, '2026-12-21', 'dzikir-pagi', 1);
    s = setValue(s, '2026-12-21', 'tilawah', -3);
    expect(valueOf(s, '2026-12-21', 'fardhu-waktu')).toBe(5);
    expect(valueOf(s, '2026-12-21', 'dzikir-pagi')).toBe(1);
    expect(valueOf(s, '2026-12-21', 'tilawah')).toBe(0);
    expect(s.days['2026-12-21'].v).not.toHaveProperty('tilawah');
  });

  it('hari tanpa isian dibuang dari data', () => {
    let s = setValue(santri(), '2026-12-21', 'olahraga', 1);
    s = setValue(s, '2026-12-21', 'olahraga', 0);
    expect(s.days).toEqual({});
  });

  it('persentase: nilai ÷ target, shaum sunnah hanya dihitung bila dikerjakan', () => {
    let s = applyRole(defaultState(), 'santri');
    for (const item of ITEMS) s = setItemEnabled(s, item.id, ['fardhu-waktu', 'tilawah', 'shaum'].includes(item.id));
    s = setValue(s, '2026-12-21', 'fardhu-waktu', 5);
    s = setValue(s, '2026-12-21', 'tilawah', 2); // target 5 halaman → 40%
    expect(dayScore(s, '2026-12-21')).toMatchObject({ done: 1, total: 2, percent: 70, filled: true });
    s = setValue(s, '2026-12-21', 'shaum', 1);
    expect(dayScore(s, '2026-12-21')).toMatchObject({ done: 2, total: 3, percent: 80 });
    s = setTarget(s, 'tilawah', 2);
    expect(dayScore(s, '2026-12-21').percent).toBe(100);
  });

  it('paraf dan tanda isian diubah setelah diparaf', () => {
    let s = setValue(santri(), '2026-12-21', 'tilawah', 3, 1000);
    s = setParaf(s, '2026-12-21', ' Ibu ', 2000);
    expect(s.days['2026-12-21'].p).toEqual({ by: 'Ibu', at: 2000 });
    expect(s.paraf.signer).toBe('Ibu');
    expect(changedAfterParaf(s, '2026-12-21')).toBe(false);
    s = setValue(s, '2026-12-21', 'tilawah', 5, 3000);
    expect(changedAfterParaf(s, '2026-12-21')).toBe(true);
    s = clearParaf(s, '2026-12-21');
    expect(s.days['2026-12-21'].p).toBeUndefined();
  });

  it('muhasabah tersimpan per pekan (Senin–Ahad)', () => {
    expect(weekStart('2026-12-21')).toBe('2026-12-21');
    expect(weekStart('2026-12-27')).toBe('2026-12-21');
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
    let s = setWeekNote(santri(), '2026-12-24', 'best', 'Tahajud setiap malam');
    expect(s.weeks['2026-12-21'].best).toBe('Tahajud setiap malam');
    s = setWeekNote(s, '2026-12-24', 'best', '');
    expect(s.weeks).toEqual({});
  });
});

describe('mutabaah: rekap', () => {
  it('rentang tanggal melewati pergantian tahun', () => {
    const days = daysBetween('2026-12-21', '2027-01-09');
    expect(days).toHaveLength(20);
    expect(days.at(-1)).toBe('2027-01-09');
    expect(daysBetween('2027-01-09', '2026-12-21')).toEqual([]);
  });

  it('rekap per amalan dan hari yang belum tiba tidak dihitung', () => {
    let s = santri();
    s = setValue(s, '2026-12-21', 'tilawah', 6);
    s = setValue(s, '2026-12-22', 'tilawah', 2);
    s = setValue(s, '2026-12-22', 'dzikir-pagi', 1);
    s = setParaf(s, '2026-12-22', 'Ayah', 1);
    const summary = summarize(s, '2026-12-21', '2026-12-27', '2026-12-23');
    expect(summary.dayCount).toBe(3);
    expect(summary.filledDays).toBe(2);
    expect(summary.paraf).toBe(1);
    const tilawah = summary.perItem.find((item) => item.id === 'tilawah');
    expect(tilawah).toMatchObject({ sum: 8, doneDays: 2, reached: 1, percent: 33 });
    expect(summary.days.filter((day) => day.future)).toHaveLength(4);
    const text = shareText({ ...s, profile: { ...s.profile, name: 'Fulan' } }, summary);
    expect(text).toContain('Nama santri: Fulan');
    expect(text).toContain('Tilawah (membaca Al-Qur’an): 8 halaman');
    expect(text).toContain('Diparaf orang tua / wali: 1/3 hari');
  });

  it('hari berturut-turut dihitung sampai kemarin bila hari ini belum diisi', () => {
    let s = santri();
    for (const day of ['2026-12-20', '2026-12-21', '2026-12-22']) s = setValue(s, day, 'olahraga', 1);
    expect(streak(s, '2026-12-23')).toBe(3);
    expect(streak(s, '2026-12-22')).toBe(3);
    expect(streak(s, '2026-12-25')).toBe(0);
  });
});

describe('mutabaah: amalan sendiri', () => {
  it('ditambah, diberi target, lalu dihapus bersama isiannya', () => {
    let s = addCustomItem(santri(), { label: 'Mengajar halaqah', type: 'number', unit: 'kelompok', target: 2 });
    const item = s.custom[0];
    expect(item).toMatchObject({ label: 'Mengajar halaqah', type: 'number', unit: 'kelompok', target: 2, group: 'tambahan' });
    s = setValue(s, '2026-12-21', item.id, 3);
    s = setTarget(s, item.id, 4);
    expect(s.custom[0].target).toBe(4);
    s = removeCustomItem(s, item.id);
    expect(s.custom).toEqual([]);
    expect(s.days).toEqual({});
  });

  it('nama kosong ditolak dan jumlahnya dibatasi', () => {
    let s = addCustomItem(santri(), { label: '   ' });
    expect(s.custom).toEqual([]);
    for (let i = 0; i < 15; i += 1) s = addCustomItem(s, { label: `Amalan ${i}` });
    expect(s.custom.length).toBe(12);
  });
});

describe('mutabaah: penyimpanan', () => {
  it('simpan dan baca kembali; data lama lebih dari ± 2 tahun dibuang', () => {
    let s = setValue(santri(), '2026-12-21', 'tilawah', 3);
    s = setValue(s, '2024-01-01', 'tilawah', 3);
    saveState(s, localStorage, '2026-12-21');
    const loaded = loadState(localStorage);
    expect(valueOf(loaded, '2026-12-21', 'tilawah')).toBe(3);
    expect(loaded.days['2024-01-01']).toBeUndefined();
    expect(loaded.role).toBe('santri');
  });

  it('data rusak atau asing tidak membuat aplikasi gagal', () => {
    localStorage.setItem(MUTABAAH_KEY, '{rusak');
    expect(loadState(localStorage)).toEqual(defaultState());
    const s = normalizeState({
      role: 'admin', off: ['tidak-ada', 'olahraga'], targets: { tilawah: 9999, 'dzikir-pagi': 3 },
      days: { kemarin: { v: { tilawah: 1 } }, '2026-12-21': { v: { tilawah: '4', palsu: 1, 'dzikir-pagi': true } } },
      custom: [{ id: '../x', label: 'jahat' }, { id: 'c-abc', label: 'Baik', type: 'number', target: 0 }],
    });
    expect(s.role).toBeNull();
    expect(s.off).toEqual(['olahraga']);
    expect(s.targets).toEqual({ tilawah: 604 });
    expect(Object.keys(s.days)).toEqual(['2026-12-21']);
    expect(s.days['2026-12-21'].v).toEqual({ tilawah: 4, 'dzikir-pagi': 1 });
    expect(s.custom).toEqual([{ id: 'c-abc', group: 'tambahan', label: 'Baik', type: 'number', custom: true, unit: 'kali', max: 999, target: 1 }]);
  });

  it('tampil di ringkasan data cadangan', () => {
    const s = setValue(santri(), '2026-12-21', 'tilawah', 3);
    expect(mutabaahDataLine(JSON.stringify(s))).toBe('Mutabaah yaumiyah: 1 hari tercatat');
    expect(summarizeData({ [MUTABAAH_KEY]: JSON.stringify(s) })).toContain('Mutabaah yaumiyah: 1 hari tercatat');
    expect(mutabaahDataLine(JSON.stringify(defaultState()))).toBeNull();
  });
});

describe('mutabaah: identitas', () => {
  it('sebutan isian mengikuti peran dan semuanya tidak wajib', () => {
    expect(profileFields(santri()).map((field) => field.label)).toEqual(['Nama santri', 'Kelas / hujroh', 'Asal pesantren', 'Musyrif/ah']);
    expect(profileFields(applyRole(defaultState(), 'umum')).map((field) => field.label)).toEqual(['Nama', 'Kelompok', 'Lembaga / komunitas', 'Pembimbing']);
    expect(profileLine(santri())).toBe('');
  });

  it('tampil di ringkasan untuk musyrif', () => {
    const s = {
      ...santri(),
      profile: { name: 'Fulan', group: '7A / Hujroh Al-Fatih', institution: 'Pesantren Peradaban', mentor: 'Ustadz Ahmad' },
    };
    expect(profileLine(s)).toBe('Fulan · 7A / Hujroh Al-Fatih · Pesantren Peradaban');
    const text = shareText(s, summarize(s, '2026-12-21', '2026-12-21'));
    expect(text).toContain('Nama santri: Fulan');
    expect(text).toContain('Kelas / hujroh: 7A / Hujroh Al-Fatih');
    expect(text).toContain('Asal pesantren: Pesantren Peradaban');
    expect(text).toContain('Musyrif/ah: Ustadz Ahmad');
  });
});

describe('mutabaah: pengingat', () => {
  it('hanya untuk yang sudah memakai mutabaah dan hari ini belum diisi', () => {
    expect(needsReminder(defaultState(), '2026-12-21')).toBe(false);
    let s = santri();
    expect(needsReminder(s, '2026-12-21')).toBe(true);
    s = setValue(s, '2026-12-21', 'olahraga', 1);
    expect(needsReminder(s, '2026-12-21')).toBe(false);
    expect(needsReminder(s, '2026-12-22')).toBe(true);
    expect(needsReminder({ ...s, remind: false }, '2026-12-22')).toBe(false);
  });

  it('pengingat menyala bila belum pernah diatur, dan pilihan mati tersimpan', () => {
    expect(normalizeState({ role: 'umum' }).remind).toBe(true);
    expect(normalizeState({ role: 'umum', remind: false }).remind).toBe(false);
  });

  it('notifikasi berikutnya jam 20.00 hari ini, atau besok bila sudah lewat', () => {
    expect(nextNotifyTime(new Date(2026, 11, 21, 7, 30))).toEqual(new Date(2026, 11, 21, 20, 0));
    expect(nextNotifyTime(new Date(2026, 11, 21, 20, 0))).toEqual(new Date(2026, 11, 22, 20, 0));
    expect(nextNotifyTime(new Date(2026, 11, 31, 22, 15))).toEqual(new Date(2027, 0, 1, 20, 0));
  });

  it('notifikasi sekali sehari mulai jam 20.00 bila hari ini belum diisi', () => {
    const s = santri();
    expect(shouldNotify(s, new Date(2026, 11, 21, 19, 59), '')).toBe(false);
    expect(shouldNotify(s, new Date(2026, 11, 21, 20, 0), '')).toBe(true);
    expect(shouldNotify(s, new Date(2026, 11, 21, 23, 30), '2026-12-20')).toBe(true);
    expect(shouldNotify(s, new Date(2026, 11, 21, 21, 0), '2026-12-21')).toBe(false);
    expect(shouldNotify(setValue(s, '2026-12-21', 'olahraga', 1), new Date(2026, 11, 21, 20, 0), '')).toBe(false);
    expect(shouldNotify({ ...s, remind: false }, new Date(2026, 11, 21, 20, 0), '')).toBe(false);
    expect(shouldNotify(defaultState(), new Date(2026, 11, 21, 20, 0), '')).toBe(false);
  });
});
