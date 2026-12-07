import { rng, shuffle } from '../cards/cards';

export interface LixiState {
  phase: 'setup' | 'open' | 'done';
  total: number;
  /** Amount in each envelope. Only opened ones are shown on screen. */
  envelopes: number[];
  /** Envelope index -> who opened it. */
  opened: Record<number, string>;
  /** Who -> the envelope they opened. */
  by: Record<string, number>;
}
export type LixiAction = { type: 'start'; total: number; count: number; seed: number } | { type: 'open'; idx: number } | { type: 'finish' } | { type: 'again' };

export const MIN_ENVELOPES = 2;
export const MAX_ENVELOPES = 12;
export const MIN_TOTAL = 10;
export const MAX_TOTAL = 100000;
export const init = (): LixiState => ({ phase: 'setup', total: 0, envelopes: [], opened: {}, by: {} });

/** Random split like the red-packet apps: every envelope gets at least 1 and the amounts add up to `total`. */
export function split(total: number, count: number, rand: () => number): number[] {
  const out: number[] = [];
  let left = total;
  for (let i = 0; i < count - 1; i++) {
    const remaining = count - i;
    const room = left - (remaining - 1); // keep 1 for each envelope still to fill
    const limit = Math.min(room, Math.floor((2 * left) / remaining));
    const a = Math.max(1, Math.min(room, 1 + Math.floor(rand() * limit)));
    out.push(a);
    left -= a;
  }
  out.push(left);
  return out;
}

export function reduce(s: LixiState, a: LixiAction, who: string): LixiState {
  switch (a.type) {
    case 'start': {
      if (!Number.isInteger(a.total) || a.total < MIN_TOTAL || a.total > MAX_TOTAL) throw new Error('bad total');
      if (!Number.isInteger(a.count) || a.count < MIN_ENVELOPES || a.count > MAX_ENVELOPES || a.total < a.count) throw new Error('bad count');
      const r = rng(a.seed);
      return { phase: 'open', total: a.total, envelopes: shuffle(split(a.total, a.count, r), r), opened: {}, by: {} };
    }
    case 'open': {
      if (s.phase !== 'open') return s;
      if (!Number.isInteger(a.idx) || a.idx < 0 || a.idx >= s.envelopes.length) throw new Error('no such envelope');
      if (a.idx in s.opened || who in s.by) return s;
      const opened = { ...s.opened, [a.idx]: who };
      return { ...s, opened, by: { ...s.by, [who]: a.idx }, phase: Object.keys(opened).length === s.envelopes.length ? 'done' : 'open' };
    }
    case 'finish':
      return s.phase === 'open' && Object.keys(s.opened).length > 0 ? { ...s, phase: 'done' } : s;
    case 'again':
      return init();
  }
}
