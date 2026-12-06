/* ==========================================================================
 * Khmer Lunar Calendar (ចន្ទគតិ) — Chhankitek algorithm
 * Based on the traditional calculation (Aharkun / Avoman / Bodithey)
 * used by momentkh. No dependencies. Works in browser (window.KhmerLunar)
 * and Node (module.exports) for testing.
 * ========================================================================== */
(function (root) {
  'use strict';

  const M = {
    MIGASIR: 0, BOS: 1, MEAK: 2, PHALKUN: 3, CHETR: 4, PISAK: 5, JES: 6,
    ASAT: 7, SRAPOAN: 8, PHUTRABOT: 9, ASSOCH: 10, KADEUK: 11,
    PATHAMASAT: 12, TUTIYASAT: 13
  };
  const LUNAR_MONTHS = ['មិគសិរ', 'បុស្ស', 'មាឃ', 'ផល្គុន', 'ចេត្រ', 'ពិសាខ', 'ជេស្ឋ',
    'អាសាឍ', 'ស្រាពណ៍', 'ភទ្របទ', 'អស្សុជ', 'កត្តិក', 'បឋមាសាឍ', 'ទុតិយាសាឍ'];
  const ANIMALS = ['ជូត', 'ឆ្លូវ', 'ខាល', 'ថោះ', 'រោង', 'ម្សាញ់', 'មមី', 'មមែ', 'វក', 'រកា', 'ច', 'កុរ'];
  const SAKS = ['សំរឹទ្ធិស័ក', 'ឯកស័ក', 'ទោស័ក', 'ត្រីស័ក', 'ចត្វាស័ក', 'បញ្ចស័ក', 'ឆស័ក', 'សប្តស័ក', 'អដ្ឋស័ក', 'នព្វស័ក'];
  const WEEKDAYS = ['អាទិត្យ', 'ចន្ទ', 'អង្គារ', 'ពុធ', 'ព្រហស្បតិ៍', 'សុក្រ', 'សៅរ៍'];
  const SOLAR_MONTHS = ['មករា', 'កុម្ភៈ', 'មីនា', 'មេសា', 'ឧសភា', 'មិថុនា', 'កក្កដា', 'សីហា', 'កញ្ញា', 'តុលា', 'វិច្ឆិកា', 'ធ្នូ'];
  const KH_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];

  const toKhmerNum = (n) => String(n).replace(/[0-9]/g, d => KH_DIGITS[+d]);

  // ---- Core yearly calculations (keyed by Buddhist Era year) ----
  const aharkun = (be) => Math.floor((be * 292207 + 499) / 800) + 4;
  const aharkunMod = (be) => (be * 292207 + 499) % 800;
  const avoman = (be) => (11 * aharkun(be) + 25) % 692;
  const bodithey = (be) => {
    const ahk = aharkun(be);
    const avml = Math.floor((11 * ahk + 25) / 692);
    return (avml + ahk + 29) % 30;
  };
  const isSolarLeap = (be) => (800 - aharkunMod(be)) <= 207;

  // 0 normal, 1 leap month, 2 leap day, 3 both
  const boditheyLeapCache = new Map();
  const boditheyLeap = (be) => {
    if (boditheyLeapCache.has(be)) return boditheyLeapCache.get(be);
    const av = avoman(be);
    const bd = bodithey(be);
    let bLeap = (bd >= 25 || bd <= 5) ? 1 : 0;
    let aLeap = 0;
    if (isSolarLeap(be)) {
      if (av <= 126) aLeap = 1;
    } else if (av <= 137) {
      aLeap = avoman(be + 1) === 0 ? 0 : 1; // 137/0 case → normal
    }
    if (bd === 25 && bodithey(be + 1) === 5) bLeap = 0;
    if (bd === 24 && bodithey(be + 1) === 6) bLeap = 1;
    let r = 0;
    if (bLeap && aLeap) r = 3; else if (bLeap) r = 1; else if (aLeap) r = 2;
    boditheyLeapCache.set(be, r);
    return r;
  };
  // Effective: 0 normal, 1 leap month (អធិកមាស), 2 leap day (ចន្ទ្រាធិមាស)
  const protetinLeap = (be) => {
    const b = boditheyLeap(be);
    if (b === 3) return 1;
    if (b === 1 || b === 2) return b;
    if (boditheyLeap(be - 1) === 3) return 2;
    return 0;
  };

  const daysInMonth = (month, be) => {
    if (month === M.JES && protetinLeap(be) === 2) return 30;
    if (month === M.PATHAMASAT || month === M.TUTIYASAT) return 30;
    return month % 2 === 0 ? 29 : 30;
  };
  const nextMonth = (month, be) => {
    if (month === M.JES) return protetinLeap(be) === 1 ? M.PATHAMASAT : M.ASAT;
    if (month === M.KADEUK) return M.MIGASIR;
    if (month === M.PATHAMASAT) return M.TUTIYASAT;
    if (month === M.TUTIYASAT) return M.SRAPOAN;
    return month + 1;
  };

  const DAY_MS = 86400000;
  const dayNumber = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
  const maybeBE = (dn) => {
    const g = new Date(dn * DAY_MS);
    return g.getUTCMonth() + 1 <= 4 ? g.getUTCFullYear() + 543 : g.getUTCFullYear() + 544;
  };

  // Epoch: 1 January 1900 = ១កើត ខែបុស្ស
  const EPOCH = dayNumber(1900, 1, 1);
  // Checkpoint cache (start of a lunar month) to keep repeated lookups fast
  let checkpoint = { dn: EPOCH, month: M.BOS };

  const findLunar = (target) => {
    let start = (checkpoint.dn <= target) ? checkpoint : { dn: EPOCH, month: M.BOS };
    let dn = start.dn;
    let month = start.month;
    for (;;) {
      const dim = daysInMonth(month, maybeBE(dn));
      if (target - dn < dim) break;
      dn += dim;
      month = nextMonth(month, maybeBE(dn));
    }
    checkpoint = { dn, month };
    return { month, day: target - dn }; // day: 0..29
  };

  /**
   * Convert a JS Date (local calendar day) to Khmer lunar info.
   */
  const fromDate = (date) => {
    const d = date instanceof Date ? date : new Date(date);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const dd = d.getDate();
    const target = dayNumber(y, m, dd);
    if (target < EPOCH) throw new Error('Date before 1900 not supported');
    const { month, day } = findLunar(target);

    // Buddhist Era changes on ១រោច ខែពិសាខ (the day after Visak Bochea, day index 15)
    let be;
    if (m <= 3) be = y + 543;
    else if (m >= 7) be = y + 544;
    else if (month === M.PHALKUN || month === M.CHETR) be = y + 543;
    else if (month === M.PISAK) be = day >= 15 ? y + 544 : y + 543;
    else be = y + 544;

    // Animal year & Sak change at Khmer New Year (≈ 14 & 16 April)
    const afterNewYear = m > 4 || (m === 4 && dd >= 14);
    const afterLeungSak = m > 4 || (m === 4 && dd >= 16);
    const animalYear = afterNewYear ? y : y - 1;
    const sakYear = afterLeungSak ? y : y - 1;
    const animal = ANIMALS[(((animalYear - 4) % 12) + 12) % 12];
    const sak = SAKS[(((sakYear - 638) % 10) + 10) % 10];

    const moonDay = day < 15 ? `${toKhmerNum(day + 1)}កើត` : `${toKhmerNum(day - 14)}រោច`;
    return {
      weekday: WEEKDAYS[d.getDay()],
      moonDay,
      lunarMonth: LUNAR_MONTHS[month],
      lunarMonthIndex: month,
      lunarDayIndex: day,
      animal,
      sak,
      be,
      solarDay: dd,
      solarMonth: SOLAR_MONTHS[m - 1],
      solarYear: y
    };
  };

  /** ថ្ងៃចន្ទ ៦រោច ខែកត្តិក ឆ្នាំមមី អដ្ឋស័ក ពុទ្ធសករាជ ២៥៧០ */
  const formatLunar = (date) => {
    const k = fromDate(date);
    return `ថ្ងៃ${k.weekday} ${k.moonDay} ខែ${k.lunarMonth} ឆ្នាំ${k.animal} ${k.sak} ពុទ្ធសករាជ ${toKhmerNum(k.be)}`;
  };
  /** ថ្ងៃទី៣០ ខែវិច្ឆិកា ឆ្នាំ២០២៦ */
  const formatSolar = (date) => {
    const k = fromDate(date);
    return `ថ្ងៃទី${toKhmerNum(k.solarDay)} ខែ${k.solarMonth} ឆ្នាំ${toKhmerNum(k.solarYear)}`;
  };
  const formatFull = (date) => `${formatLunar(date)} ត្រូវនឹង${formatSolar(date)}`;

  const api = { fromDate, formatLunar, formatSolar, formatFull, toKhmerNum };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KhmerLunar = api;
})(typeof window !== 'undefined' ? window : globalThis);
