import { rng } from '../cards/cards';

export interface StrawState {
  phase: 'setup' | 'draw' | 'result';
  /** How many straws. One of them is short. */
  n: number;
  loser: number;
  /** Which forfeit (the screen takes this modulo its list length). */
  forfeit: number;
  /** Straw index -> who drew it. */
  picks: Record<number, string>;
  /** Who -> the straw they drew. */
  by: Record<string, number>;
}
export type StrawAction = { type: 'start'; n: number; seed: number } | { type: 'draw'; idx: number } | { type: 'again' };

export const MIN_STRAWS = 2;
export const MAX_STRAWS = 12;
export const init = (): StrawState => ({ phase: 'setup', n: 0, loser: 0, forfeit: 0, picks: {}, by: {} });

export function reduce(s: StrawState, a: StrawAction, who: string): StrawState {
  switch (a.type) {
    case 'start': {
      if (!Number.isInteger(a.n) || a.n < MIN_STRAWS || a.n > MAX_STRAWS) throw new Error('bad count');
      const r = rng(a.seed);
      return { phase: 'draw', n: a.n, loser: Math.floor(r() * a.n), forfeit: Math.floor(r() * 1000), picks: {}, by: {} };
    }
    case 'draw': {
      if (s.phase !== 'draw') return s;
      if (!Number.isInteger(a.idx) || a.idx < 0 || a.idx >= s.n) throw new Error('no such straw');
      if (a.idx in s.picks || who in s.by) return s;
      const picks = { ...s.picks, [a.idx]: who };
      return { ...s, picks, by: { ...s.by, [who]: a.idx }, phase: Object.keys(picks).length === s.n ? 'result' : 'draw' };
    }
    case 'again':
      return init();
  }
}
