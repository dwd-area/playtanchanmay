import { rng } from '../cards/cards';

export interface WheelSpin {
  n: number;
  by: string;
  idx: number;
  name: string;
}
export interface WheelState {
  options: string[];
  /** The last few spins, newest last. */
  spins: WheelSpin[];
  count: number;
}
export type WheelAction = { type: 'set'; options: string[] } | { type: 'spin'; seed: number };

export const MAX_OPTIONS = 16;
export const init = (): WheelState => ({ options: [], spins: [], count: 0 });

export function cleanOptions(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list.map((x) => String(x).trim().slice(0, 40)).filter(Boolean).slice(0, MAX_OPTIONS);
}

export function reduce(s: WheelState, a: WheelAction, by: string): WheelState {
  switch (a.type) {
    case 'set':
      return { ...s, options: cleanOptions(a.options) };
    case 'spin': {
      if (s.options.length < 2) throw new Error('need at least two options');
      const idx = Math.floor(rng(a.seed)() * s.options.length);
      return { ...s, count: s.count + 1, spins: [...s.spins, { n: s.count + 1, by, idx, name: s.options[idx] }].slice(-8) };
    }
  }
}
