// The secret "little you" in Sâm lốc: a mischievous devil that tempts players with card swaps (cheating).
// The butler catches some cheaters when the game ends. Everything here is pure and driven by the game's seed, so every
// player's screen computes the same offers. Only the player an offer is for ever sees it (the View hides the rest).
import { rankOf, rng, sortCards } from './cards';

export const FINE = 5; // points a caught cheater pays (to the butler)
export const TRAP_CHANCE = 0.25; // share of offers that make the hand worse
export const PEEK_CHANCE = 0.3; // share of offers that show you another player's cards instead of swapping
export const MAX_TAKEN = 2; // offers one player may accept per game
const OFFER_WEIGHTS = [0.25, 0.35, 0.25, 0.15]; // chance that a player gets 0, 1, 2 or 3 offers in a game
const CATCH_BASE = 0.5; // chance to catch a player who cheated once…
const CATCH_PER_EXTRA = 0.15; // …plus this for every further swap

export interface Slot {
  to: string;
  /** The offer appears on `to`'s turn once this many plays have been made at the table. */
  after: number;
  done: boolean;
}
/** Swap: the devil takes `out` and gives `get` (hidden until you sign). Peek: you get to see `cards` from `of`'s hand. */
export type DevilOffer =
  | { kind: 'swap'; to: string; out: number; get: number; trap: boolean }
  | { kind: 'peek'; to: string; of: string; cards: number[]; trap: false };
export type DevilCheat =
  | { kind: 'swap'; by: string; out: number; get: number; trap: boolean }
  | { kind: 'peek'; by: string; of: string; cards: number[] };
export type CheatAct = { kind: 'swap'; out: number; get: number; trap: boolean } | { kind: 'peek'; of: string; cards: number[] };
export interface DevilState {
  seed: number;
  slots: Slot[];
  /** Offers made so far (also feeds the randomness of the next one). */
  made: number;
  plays: number;
  /** Cards nobody was dealt. */
  stock: number[];
  /** Cards already played this game (the devil may recycle them). */
  played: number[];
  offer: DevilOffer | null;
  /** Everyone who was shown an offer this game. */
  offered: string[];
  cheats: DevilCheat[];
  /** Halo count per player over the match: offered something and said no every time. */
  halos: Record<string, number>;
}
export interface Trial {
  caught: { by: string; acts: CheatAct[] }[];
  /** Players who were tempted and refused every time. */
  saints: string[];
  fines: Record<string, number>;
}

export function newDevil(seed: number, players: string[], stock: number[], halos: Record<string, number> = {}): DevilState {
  const rand = rng((seed ^ 0x9e3779b9) >>> 0);
  const counts = players.map(() => {
    const r = rand();
    let acc = 0;
    for (let i = 0; i < OFFER_WEIGHTS.length; i++) {
      acc += OFFER_WEIGHTS[i];
      if (r < acc) return i;
    }
    return OFFER_WEIGHTS.length - 1;
  });
  // At least two players are always tempted.
  while (counts.filter((c) => c > 0).length < Math.min(2, players.length)) {
    const zero = counts.map((c, i) => (c === 0 ? i : -1)).filter((i) => i >= 0);
    counts[zero[Math.floor(rand() * zero.length)]] = 1;
  }
  const slots: Slot[] = [];
  players.forEach((to, i) => {
    let after = 1 + Math.floor(rand() * 5);
    for (let k = 0; k < counts[i]; k++) {
      slots.push({ to, after, done: false });
      after += 3 + Math.floor(rand() * 4);
    }
  });
  return { seed: (seed ^ 0x9e3779b9) >>> 0, slots, made: 0, plays: 0, stock: sortCards(stock), played: [], offer: null, offered: [], cheats: [], halos };
}

/** How good a hand is for shedding cards: pairs, triples, quads and runs help; lonely low cards hurt. */
export function handValue(hand: number[]): number {
  const counts = new Array(13).fill(0);
  for (const c of hand) counts[rankOf(c)]++;
  let v = 0;
  for (let r = 0; r < 13; r++) {
    const n = counts[r];
    v += n === 2 ? 3 : n === 3 ? 8 : n === 4 ? 15 : 0;
    if (n === 1 && r <= 3) v -= 1;
    if (n >= 1 && r === 12) v += 2; // a 2 is a strong card
  }
  let run = 0;
  for (let r = 0; r < 12; r++) {
    if (counts[r] > 0) {
      run++;
      if (run >= 3) v += 2;
    } else run = 0;
  }
  return v;
}

const swapped = (hand: number[], out: number, get: number) => sortCards([...hand.filter((c) => c !== out), get]);

const rankCounts = (hand: number[]) => {
  const counts = new Array(13).fill(0);
  for (const c of hand) counts[rankOf(c)]++;
  return counts;
};
/** Length of the run of consecutive ranks (2s excluded) that contains rank r. */
const runLen = (counts: number[], r: number) => {
  if (r >= 12 || !counts[r]) return 0;
  let lo = r;
  let hi = r;
  while (lo > 0 && counts[lo - 1] > 0) lo--;
  while (hi < 11 && counts[hi + 1] > 0) hi++;
  return hi - lo + 1;
};
/** What a swap builds: a triple (get matches a pair), a run of 3+ (get fills the gap), a pair (get matches a single), or nothing worth it.
 *  The card taken away must be a spare one: never part of a pair, a triple or a run. */
export function comboOf(hand: number[], out: number, get: number): 'triple' | 'run' | 'pair' | null {
  const counts = rankCounts(hand);
  const ro = rankOf(out);
  const rg = rankOf(get);
  if (ro === 12 || rg === 12 || ro === rg) return null;
  if (counts[ro] >= 2 || runLen(counts, ro) >= 3) return null;
  const after = counts.slice();
  after[ro]--;
  after[rg]++;
  if (counts[rg] === 2) return 'triple';
  if (counts[rg] === 0 && runLen(after, rg) >= 3) return 'run';
  if (counts[rg] === 1) return 'pair';
  return null;
}

/** Picks the swap for one offer. An honest offer builds a real combination (a pair, a triple or a run) out of a spare card; a trap makes the hand a little worse.
 *  Never hands out a 2 or a four of a kind. Returns null when nothing good can be offered. */
export function makeOffer(hand: number[], pool: number[], rand: () => number): { out: number; get: number; trap: boolean } | null {
  const base = handValue(hand);
  const options: { out: number; get: number; d: number; combo: ReturnType<typeof comboOf> }[] = [];
  for (const out of hand) {
    for (const get of pool) {
      if (rankOf(get) === 12 || rankOf(get) === rankOf(out)) continue;
      const next = swapped(hand, out, get);
      if (next.filter((c) => rankOf(c) === rankOf(get)).length >= 4) continue;
      options.push({ out, get, d: handValue(next) - base, combo: comboOf(hand, out, get) });
    }
  }
  const choose = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const wantTrap = rand() < TRAP_CHANCE;
  if (wantTrap) {
    const bad = options.filter((o) => o.d <= -1 && o.d >= -4);
    if (bad.length) {
      const o = choose(bad);
      return { out: o.out, get: o.get, trap: true };
    }
  }
  const good = options.filter((o) => o.combo && o.d >= 1);
  if (!good.length) return null;
  // Triples and runs are the big prizes, so they come up more often than a plain pair.
  const weight = { triple: 4, run: 4, pair: 2 } as const;
  const bag = good.flatMap((o) => Array.from({ length: weight[o.combo!] }, () => o));
  const o = choose(bag);
  return { out: o.out, get: o.get, trap: false };
}

export const applySwap = swapped;

/** An offer to look at one or two cards of another player's hand. */
export function makePeek(hands: Record<string, number[]>, me: string, rand: () => number): { of: string; cards: number[] } | null {
  const victims = Object.keys(hands).filter((p) => p !== me && hands[p].length >= 3);
  if (!victims.length) return null;
  const of = victims[Math.floor(rand() * victims.length)];
  const hand = [...hands[of]];
  const n = rand() < 0.5 ? 1 : 2;
  const cards: number[] = [];
  for (let i = 0; i < n; i++) cards.push(hand.splice(Math.floor(rand() * hand.length), 1)[0]);
  return { of, cards: sortCards(cards) };
}

/** Decide who the butler catches. More swaps make a player easier to catch; the butler never sees everything. */
export function settleTrial(d: DevilState, players: string[]): Trial {
  const rand = rng((d.seed ^ 0x5bd1e995) >>> 0);
  const cheaters = players.filter((p) => d.cheats.some((c) => c.by === p));
  const caught: Trial['caught'] = [];
  for (const by of cheaters) {
    const mine = d.cheats.filter((c) => c.by === by);
    const p = Math.min(0.9, CATCH_BASE + CATCH_PER_EXTRA * (mine.length - 1));
    if (rand() < p)
      caught.push({
        by,
        acts: mine.map((c): CheatAct => (c.kind === 'swap' ? { kind: 'swap', out: c.out, get: c.get, trap: c.trap } : { kind: 'peek', of: c.of, cards: c.cards })),
      });
  }
  const saints = d.offered.filter((p) => !cheaters.includes(p));
  return { caught, saints, fines: Object.fromEntries(caught.map((c) => [c.by, FINE])) };
}
