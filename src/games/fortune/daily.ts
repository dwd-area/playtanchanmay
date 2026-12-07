import { FX } from './content';
import { below, seededRand } from './rand';

const L = FX.en.daily;

/** One person's reading for one day. Only numbers: the text comes from content.ts in the viewer's language. */
export interface Reading {
  overall: number;
  love: number;
  money: number;
  work: number;
  vibe: number;
  /** Stars (1-5) for love, money, work, vibe. */
  stars: [number, number, number, number];
  colour: number;
  number: number;
  advice: number;
}

/** Same person + same day = same reading, on every device. Nobody can re-roll by refreshing. */
export function dailyReading(userId: string, day: string): Reading {
  const r = seededRand(`${userId}:${day}`);
  const pick = (n: number) => below(r, n);
  return {
    overall: pick(L.overall.length),
    love: pick(L.loveLines.length),
    money: pick(L.moneyLines.length),
    work: pick(L.workLines.length),
    vibe: pick(L.vibeLines.length),
    stars: [1 + pick(5), 1 + pick(5), 1 + pick(5), 1 + pick(5)],
    colour: pick(L.colours.length),
    number: 1 + pick(99),
    advice: pick(L.adviceLines.length),
  };
}

export const totalStars = (r: Reading) => r.stars.reduce((a, b) => a + b, 0);
export const isDayKey = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
