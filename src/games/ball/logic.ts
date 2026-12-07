import { rng } from '../cards/cards';

/** Number of answers in content.ts (ball.answers). */
export const ANSWER_COUNT = 20;
export interface BallAsk {
  n: number;
  by: string;
  q: string;
  a: number;
}
export interface BallState {
  asks: BallAsk[];
  count: number;
}
export type BallAction = { type: 'ask'; q: string; seed: number };

export const init = (): BallState => ({ asks: [], count: 0 });

export function reduce(s: BallState, a: BallAction, by: string): BallState {
  const q = String(a.q ?? '').trim().slice(0, 120);
  if (!q) throw new Error('empty question');
  const ans = Math.floor(rng(a.seed)() * ANSWER_COUNT);
  return { count: s.count + 1, asks: [...s.asks, { n: s.count + 1, by, q, a: ans }].slice(-8) };
}
