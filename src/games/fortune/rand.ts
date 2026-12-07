import { rng } from '../cards/cards';

/** Stable 32-bit hash of a string (FNV-1a). */
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A seeded generator from any text, e.g. `${userId}:${day}`. Same text, same numbers, on every device. */
export const seededRand = (key: string) => rng(hashStr(key));

/** A fresh random seed. Whoever acts supplies it, and the shared reducer stays pure. */
export const newSeed = () => Math.floor(Math.random() * 2 ** 32);

/** Random whole number from 0 to n-1. */
export const below = (rand: () => number, n: number) => Math.min(n - 1, Math.floor(rand() * n));

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
