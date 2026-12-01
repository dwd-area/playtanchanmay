import { colourOf, rankOf, suitOf, TWO } from './cards';

export type Variant = 'tienlen' | 'samloc';
export type Kind = 'single' | 'pair' | 'triple' | 'quad' | 'run' | 'dpairs' | 'free';

export interface Combo {
  kind: Kind;
  /** Cards for single/pair/triple/quad/free, ranks for a run, pairs for a double run. */
  len: number;
  /** Rank of the top card. */
  rank: number;
  /** Id of the top card (for suits). */
  top: number;
}

/**
 * What a set of cards is, or null if it is not a legal play.
 * Tiến lên: a pair is two cards of one colour; a run is one suit.
 * Sâm lốc: suits never matter.
 */
export function classify(cards: number[], v: Variant): Combo | null {
  const n = cards.length;
  if (!n || new Set(cards).size !== n) return null;
  const cs = [...cards].sort((a, b) => a - b);
  const ranks = cs.map(rankOf);
  const top = cs[n - 1];
  const tl = v === 'tienlen';
  const mk = (kind: Kind, len: number): Combo => ({ kind, len, rank: ranks[n - 1], top });

  if (n === 1) return mk('single', 1);
  if (ranks.every((r) => r === ranks[0])) {
    if (n === 2) return tl && colourOf(cs[0]) !== colourOf(cs[1]) ? null : mk('pair', 2);
    if (n === 3) return mk('triple', 3);
    if (n === 4) return mk('quad', 4);
    return null;
  }
  if (n >= 3 && ranks[n - 1] < TWO) {
    const consecutive = new Set(ranks).size === n && ranks.every((r, i) => i === 0 || r === ranks[i - 1] + 1);
    if (consecutive && (!tl || cs.every((c) => suitOf(c) === suitOf(cs[0])))) return mk('run', n);
    if (n % 2 === 0 && n >= 6) {
      let ok = true;
      for (let i = 0; i < n; i += 2) {
        if (ranks[i] !== ranks[i + 1] || (i > 0 && ranks[i] !== ranks[i - 2] + 1) || (tl && colourOf(cs[i]) !== colourOf(cs[i + 1]))) ok = false;
      }
      if (ok) return mk('dpairs', n / 2);
    }
  }
  return null;
}

/** Can `next` be played on top of `prev`? */
export function beats(prev: Combo, next: Combo, v: Variant): boolean {
  const tl = v === 'tienlen';
  if (next.kind === prev.kind && next.len === prev.len) {
    if (next.kind === 'single' && tl) {
      if (next.rank === TWO) return prev.rank !== TWO || suitOf(next.top) > suitOf(prev.top); // a 2 beats any card; 2s go by suit
      return prev.rank !== TWO && suitOf(next.top) === suitOf(prev.top) && next.rank > prev.rank; // otherwise same suit only
    }
    if (next.kind === 'pair' && tl) {
      if (next.rank === TWO) return prev.rank !== TWO || colourOf(next.top) > colourOf(prev.top); // red 2s beat black 2s
      return prev.rank !== TWO && colourOf(next.top) === colourOf(prev.top) && next.rank > prev.rank;
    }
    return next.rank > prev.rank;
  }
  // Chops (chặt)
  if (prev.kind === 'single' && prev.rank === TWO) return next.kind === 'quad' || (next.kind === 'dpairs' && next.len >= 3);
  if (prev.kind === 'pair' && prev.rank === TWO) return next.kind === 'dpairs' && next.len >= 4;
  if (prev.kind === 'dpairs' && prev.len === 3) return next.kind === 'quad';
  return false;
}

/** Playing `next` on `prev` chops a 2. */
export const isChopOfTwo = (prev: Combo, next: Combo) =>
  prev.rank === TWO && (prev.kind === 'single' || prev.kind === 'pair') && (next.kind === 'quad' || next.kind === 'dpairs');

export type InstantWin = 'fourTwos' | 'dragon' | 'sixPairs';
/** Tiến lên "tới trắng": a hand that wins on the spot. */
export function instantWin(hand: number[]): InstantWin | null {
  const count = new Array(13).fill(0);
  for (const c of hand) count[rankOf(c)]++;
  if (count[TWO] === 4) return 'fourTwos';
  if (count.slice(0, 12).every((n) => n >= 1)) return 'dragon';
  if (count.reduce((s, n) => s + Math.floor(n / 2), 0) >= 6) return 'sixPairs';
  return null;
}

/** All plays from `hand` worth suggesting (one representative per shape), cheapest first. Used for hints, not for checking moves. */
export function candidatePlays(hand: number[], v: Variant): number[][] {
  const tl = v === 'tienlen';
  const byRank: number[][] = Array.from({ length: 13 }, () => []);
  for (const c of [...hand].sort((a, b) => a - b)) byRank[rankOf(c)].push(c);
  const out: number[][] = [];
  for (const cs of byRank) for (const c of cs) out.push([c]);
  for (const cs of byRank) {
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) if (classify([cs[i], cs[j]], v)) out.push([cs[i], cs[j]]);
    if (cs.length >= 3) out.push(cs.slice(0, 3));
    if (cs.length === 4) out.push([...cs]);
  }
  // runs: one suit each in Tiến lên, lowest card of each rank in Sâm lốc
  const suits = tl ? [0, 1, 2, 3] : [-1];
  for (const s of suits) {
    const pick = (r: number) => (s < 0 ? byRank[r][0] : byRank[r].find((c) => suitOf(c) === s));
    for (let a = 0; a < 12; a++) {
      const run: number[] = [];
      for (let r = a; r < 12; r++) {
        const c = pick(r);
        if (c === undefined) break;
        run.push(c);
        if (run.length >= 3) out.push([...run]);
      }
    }
  }
  // double runs
  const pairOf = (r: number) => {
    const cs = byRank[r];
    for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) if (classify([cs[i], cs[j]], v)) return [cs[i], cs[j]];
    return null;
  };
  for (let a = 0; a < 12; a++) {
    const acc: number[] = [];
    for (let r = a; r < 12; r++) {
      const p = pairOf(r);
      if (!p) break;
      acc.push(...p);
      if (acc.length >= 6) out.push([...acc]);
    }
  }
  return out;
}
