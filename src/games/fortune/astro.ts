// The "real knowledge" behind the fortune pages: calendar rules and traditional tables, all pure functions.
// Interpretations are tradition, not science; see the banner on every page. Lunar calendar: Hồ Ngọc Đức's algorithm.

// ── Dates ───────────────────────────────────────────────────────────────────
const PI = Math.PI;

/** Julian day number of a Gregorian (or earlier Julian) calendar date. */
export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = Math.floor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  if (jd < 2299161) jd = dd + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  return jd;
}

function newMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;
  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return jd1 + C1 - deltat;
}

function sunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - PI * 2 * Math.floor(L / (PI * 2));
  return L;
}

const getSunLongitude = (dayNumber: number, tz: number) => Math.floor((sunLongitude(dayNumber - 0.5 - tz / 24) / PI) * 6);
const getNewMoonDay = (k: number, tz: number) => Math.floor(newMoon(k) + 0.5 + tz / 24);

function getLunarMonth11(yy: number, tz: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = Math.floor(off / 29.530588853);
  let nm = getNewMoonDay(k, tz);
  if (getSunLongitude(nm, tz) >= 9) nm = getNewMoonDay(k - 1, tz);
  return nm;
}

function getLeapMonthOffset(a11: number, tz: number): number {
  const k = Math.floor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitude(getNewMoonDay(k + i, tz), tz);
  do {
    last = arc;
    i++;
    arc = getSunLongitude(getNewMoonDay(k + i, tz), tz);
  } while (arc !== last && i < 14);
  return i - 1;
}

export interface LunarDate {
  day: number;
  month: number;
  /** Lunar year: it changes at Tết, not on 1 January. */
  year: number;
  leap: boolean;
}

/** Solar date to the Vietnamese lunar calendar (time zone UTC+7). */
export function solarToLunar(dd: number, mm: number, yy: number, tz = 7): LunarDate {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = Math.floor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, tz);
  if (monthStart > dayNumber) monthStart = getNewMoonDay(k, tz);
  let a11 = getLunarMonth11(yy, tz);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, tz);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, tz);
  }
  const day = dayNumber - monthStart + 1;
  const diff = Math.floor((monthStart - a11) / 29);
  let leap = false;
  let month = diff + 11;
  if (b11 - a11 > 365) {
    const leapDiff = getLeapMonthOffset(a11, tz);
    if (diff >= leapDiff) {
      month = diff + 10;
      if (diff === leapDiff) leap = true;
    }
  }
  if (month > 12) month -= 12;
  if (month >= 11 && diff < 4) lunarYear -= 1;
  return { day, month, year: lunarYear, leap };
}

export const isValidDate = (d: number, m: number, y: number) => {
  const t = new Date(y, m - 1, d);
  return y >= 1900 && y <= 2100 && t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d;
};

// ── Can Chi ─────────────────────────────────────────────────────────────────
export const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'] as const;
export const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'] as const;
/** Five elements, in this order everywhere: Kim, Mộc, Thủy, Hỏa, Thổ. */
export const ELEMENTS = ['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'] as const;

/** Index of the year Can (0..9) and Chi (0..11). */
export const yearCan = (year: number) => (((year + 6) % 10) + 10) % 10;
export const yearChi = (year: number) => (((year + 8) % 12) + 12) % 12;

/** The 30 nạp âm (each shared by two consecutive years of the 60-year cycle): name and element index. */
export const NAP_AM: readonly (readonly [string, number])[] = [
  ['Hải Trung Kim', 0], ['Lư Trung Hỏa', 3], ['Đại Lâm Mộc', 1], ['Lộ Bàng Thổ', 4], ['Kiếm Phong Kim', 0],
  ['Sơn Đầu Hỏa', 3], ['Giản Hạ Thủy', 2], ['Thành Đầu Thổ', 4], ['Bạch Lạp Kim', 0], ['Dương Liễu Mộc', 1],
  ['Tuyền Trung Thủy', 2], ['Ốc Thượng Thổ', 4], ['Tích Lịch Hỏa', 3], ['Tùng Bách Mộc', 1], ['Trường Lưu Thủy', 2],
  ['Sa Trung Kim', 0], ['Sơn Hạ Hỏa', 3], ['Bình Địa Mộc', 1], ['Bích Thượng Thổ', 4], ['Kim Bạch Kim', 0],
  ['Phúc Đăng Hỏa', 3], ['Thiên Hà Thủy', 2], ['Đại Dịch Thổ', 4], ['Thoa Xuyến Kim', 0], ['Tang Đố Mộc', 1],
  ['Đại Khê Thủy', 2], ['Sa Trung Thổ', 4], ['Thiên Thượng Hỏa', 3], ['Thạch Lựu Mộc', 1], ['Đại Hải Thủy', 2],
];
/** Nạp âm index 0..29 of a (lunar) year. 1984 = Giáp Tý starts the cycle. */
export const napAmOf = (year: number) => Math.floor((((year - 4) % 60) + 60) % 60 / 2);

export interface ChineseProfile {
  /** Lunar year the person was born in (not always the calendar year in January and February). */
  lunarYear: number;
  can: number;
  chi: number;
  napAm: number;
  /** Element index of the nạp âm (Kim 0, Mộc 1, Thủy 2, Hỏa 3, Thổ 4). */
  element: number;
}
export function chineseProfile(d: number, m: number, y: number): ChineseProfile {
  const lunarYear = solarToLunar(d, m, y).year;
  const napAm = napAmOf(lunarYear);
  return { lunarYear, can: yearCan(lunarYear), chi: yearChi(lunarYear), napAm, element: NAP_AM[napAm][1] };
}

/** Can and Chi of a day (the traditional day pillar). */
export function dayCanChi(d: number, m: number, y: number): { can: number; chi: number } {
  const jd = jdFromDate(d, m, y);
  return { can: (jd + 9) % 10, chi: (jd + 1) % 12 };
}

/** Giờ hoàng đạo: the six auspicious double-hours (Chi indexes) of a day, by the day's Chi. */
const HOANG_DAO: Record<number, number[]> = {
  2: [0, 1, 4, 5, 7, 10], 8: [0, 1, 4, 5, 7, 10], // Dần, Thân
  3: [0, 2, 3, 6, 7, 9], 9: [0, 2, 3, 6, 7, 9], // Mão, Dậu
  4: [2, 4, 5, 8, 9, 11], 10: [2, 4, 5, 8, 9, 11], // Thìn, Tuất
  5: [1, 4, 6, 7, 10, 11], 11: [1, 4, 6, 7, 10, 11], // Tỵ, Hợi
  0: [0, 1, 3, 6, 8, 9], 6: [0, 1, 3, 6, 8, 9], // Tý, Ngọ
  1: [2, 3, 5, 8, 10, 11], 7: [2, 3, 5, 8, 10, 11], // Sửu, Mùi
};
export const luckyHours = (dayChi: number): number[] => HOANG_DAO[dayChi];
/** Clock range of a Chi double-hour, e.g. Tý = 23:00-01:00. */
export const hourRange = (chi: number): string => {
  const start = (chi * 2 + 23) % 24;
  const p = (n: number) => String(n % 24).padStart(2, '0');
  return `${p(start)}:00-${p(start + 2)}:00`;
};

// ── Western zodiac ──────────────────────────────────────────────────────────
/** 0 Aries … 11 Pisces. */
export const SIGN_IDS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'] as const;
/** Day each of the signs Aries … Sagittarius starts, as month*100+day (tropical zodiac). Cusp days differ slightly between sources and years. */
const SIGN_START = [321, 420, 521, 621, 723, 823, 923, 1023, 1122] as const;
/** Fire 0, Earth 1, Air 2, Water 3 for each sign (Aries first). */
export const SIGN_ELEMENT = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3] as const;
/** Cardinal 0, Fixed 1, Mutable 2. */
export const SIGN_MODALITY = [0, 1, 2, 0, 1, 2, 0, 1, 2, 0, 1, 2] as const;
export const SIGN_PLANET = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Pluto', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'] as const;

export function westernSign(month: number, day: number): number {
  const v = month * 100 + day;
  if (v >= 1222 || v < 120) return 9; // Capricorn spans New Year
  if (v < 219) return 10; // Aquarius
  if (v < 321) return 11; // Pisces
  let sign = 0;
  for (let i = 0; i < SIGN_START.length; i++) if (v >= SIGN_START[i]) sign = i;
  return sign;
}

// ── Compatibility (the % itself is just for fun) ────────────────────────────
export type ChiRelation = 'same' | 'tamhop' | 'luchop' | 'xung' | 'none';
const TAM_HOP = [[8, 0, 4], [5, 9, 1], [2, 6, 10], [11, 3, 7]];
const LUC_HOP = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
const LUC_XUNG = [[0, 6], [1, 7], [2, 8], [3, 9], [4, 10], [5, 11]];
const inPair = (pairs: number[][], a: number, b: number) => pairs.some((p) => p.includes(a) && p.includes(b));

export function chiRelation(a: number, b: number): ChiRelation {
  if (a === b) return 'same';
  if (inPair(LUC_HOP, a, b)) return 'luchop';
  if (TAM_HOP.some((g) => g.includes(a) && g.includes(b))) return 'tamhop';
  if (inPair(LUC_XUNG, a, b)) return 'xung';
  return 'none';
}

export type ElementRelation = 'same' | 'sinh' | 'khac' | 'none';
/** Ngũ hành: sinh (generates) Kim→Thủy→Mộc→Hỏa→Thổ→Kim; khắc (overcomes) Kim→Mộc→Thổ→Thủy→Hỏa→Kim. */
const SINH = [2, 3, 4, 1, 0]; // element i generates SINH[i]: Kim→Thủy, Mộc→Hỏa, Thủy→Mộc, Hỏa→Thổ, Thổ→Kim
const KHAC = [1, 4, 3, 0, 2]; // Kim→Mộc, Mộc→Thổ, Thủy→Hỏa, Hỏa→Kim, Thổ→Thủy
export function elementRelation(a: number, b: number): ElementRelation {
  if (a === b) return 'same';
  if (SINH[a] === b || SINH[b] === a) return 'sinh';
  if (KHAC[a] === b || KHAC[b] === a) return 'khac';
  return 'none';
}

export type SignRelation = 'same' | 'match' | 'none';
/** Same element, or fire with air and earth with water (the classic matches). */
export function signRelation(a: number, b: number): SignRelation {
  const ea = SIGN_ELEMENT[a];
  const eb = SIGN_ELEMENT[b];
  if (ea === eb) return 'same';
  if ((ea === 0 && eb === 2) || (ea === 2 && eb === 0) || (ea === 1 && eb === 3) || (ea === 3 && eb === 1)) return 'match';
  return 'none';
}

/** What a friend shares with the room: only derived values, never the birth date. */
export interface Profile {
  sign: number;
  chi: number;
  napAm: number;
}
export const validProfile = (p: unknown): p is Profile => {
  const q = p as Profile;
  return !!q && Number.isInteger(q.sign) && q.sign >= 0 && q.sign < 12 && Number.isInteger(q.chi) && q.chi >= 0 && q.chi < 12 && Number.isInteger(q.napAm) && q.napAm >= 0 && q.napAm < 30;
};

export interface Compat {
  /** 15..99, never insulting: it is a game. */
  score: number;
  sign: SignRelation;
  chi: ChiRelation;
  element: ElementRelation;
}
export function compat(a: Profile, b: Profile): Compat {
  const sign = signRelation(a.sign, b.sign);
  const chi = chiRelation(a.chi, b.chi);
  const element = elementRelation(NAP_AM[a.napAm][1], NAP_AM[b.napAm][1]);
  let score = 50;
  score += sign === 'match' ? 15 : sign === 'same' ? 10 : 0;
  score += chi === 'luchop' ? 25 : chi === 'tamhop' ? 20 : chi === 'same' ? 5 : chi === 'xung' ? -15 : 0;
  score += element === 'sinh' ? 10 : element === 'same' ? 5 : element === 'khac' ? -8 : 0;
  return { score: Math.max(15, Math.min(99, score)), sign, chi, element };
}
