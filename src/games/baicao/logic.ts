// Bài cào (3 lá): three cards each, nobody is the dealer. Everyone bets, the best hand wins the losers' bets.
// Cards use the ids of games/cards/cards.ts (rank index 0..12 = 3,4,…,K,A,2; suit 0..3 = ♠ ♣ ♦ ♥).
import { fullDeck, rankOf, rng, shuffle, suitOf } from '../cards/cards';

export const BET_MS = 30_000;
export const REVEAL_MS = 20_000;
const GRACE_MS = 1500;
export const BA_TAY_MULT = 3;

/** Card points: A = 1, 2–9 face value, 10 J Q K = 0. */
export function points(card: number): number {
  const r = rankOf(card);
  if (r <= 6) return r + 3; // 3..9
  if (r <= 10) return 0; // 10 J Q K
  return r === 11 ? 1 : 2; // A, 2
}
/** Strength for tie-breaks: A lowest, then 2, 3 … 10, J, Q, K. */
export function strength(card: number): number {
  const r = rankOf(card);
  if (r <= 7) return r + 3; // 3..10
  if (r <= 10) return r + 3; // J=11 Q=12 K=13
  return r === 11 ? 1 : 2;
}
export const isFace = (card: number) => rankOf(card) >= 8 && rankOf(card) <= 10;

export interface HandInfo {
  baTay: boolean;
  /** The nút: sum of points mod 10 (0 = bù). */
  score: number;
  /** Single number to compare hands: bigger wins. */
  key: number;
}
export function evaluate(cards: number[]): HandInfo {
  const baTay = cards.length === 3 && cards.every(isFace);
  const score = cards.reduce((s, c) => s + points(c), 0) % 10;
  const top = Math.max(...cards.map((c) => strength(c) * 4 + suitOf(c)));
  return { baTay, score, key: (baTay ? 100_000 : 0) + score * 1000 + top };
}

export type Phase = 'bet' | 'reveal' | 'result' | 'end';

export interface Settings {
  /** Rounds per match; 0 = until one player is left. */
  rounds: number;
  startChips: number;
  minBet: number;
  maxBet: number;
}

export interface Settlement {
  /** Active players, best hand first. */
  order: string[];
  winner: string;
  baTay: boolean;
  delta: Record<string, number>;
}

export interface BState {
  players: string[];
  chips: Record<string, number>;
  /** Players with no chips left: they only watch. */
  out: string[];
  phase: Phase;
  round: number;
  /** Who plays this round (everyone not out at the start of the round). */
  seated: string[];
  bets: Record<string, number>;
  hands: Record<string, number[]>;
  revealed: string[];
  result: Settlement | null;
  /** When the current phase times out (ms epoch); 0 = no timer armed yet. */
  endsAt: number;
  cfg: Settings;
}

export type BAction =
  | { type: 'arm'; now: number }
  | { type: 'bet'; amount: number; seed: number; now: number }
  | { type: 'reveal'; now: number }
  | { type: 'timeout'; key: string; seed: number; now: number }
  | { type: 'next'; now: number }
  | { type: 'rematch'; now: number };

const pick = <T,>(v: unknown, allowed: T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);

export function initState(players: string[], o: Record<string, string | number> = {}): BState {
  const minBet = pick(Number(o.minBet), [10, 50, 100], 10);
  const maxBet = Math.max(minBet, pick(Number(o.maxBet), [50, 100, 200, 500], 100));
  const startChips = pick(Number(o.chips), [500, 1000, 2000], 1000);
  return {
    players,
    chips: Object.fromEntries(players.map((p) => [p, startChips])),
    out: [],
    phase: 'bet',
    round: 1,
    seated: players,
    bets: {},
    hands: {},
    revealed: [],
    result: null,
    endsAt: 0,
    cfg: { rounds: pick(Number(o.rounds), [0, 5, 10, 20], 10), startChips, minBet, maxBet },
  };
}

/** The bets a player may place: at least the minimum (or all they have), at most the maximum (or all they have). */
export function betRange(s: BState, id: string): [number, number] {
  const chips = s.chips[id] ?? 0;
  return [Math.min(s.cfg.minBet, chips), Math.min(s.cfg.maxBet, chips)];
}

export const phaseKey = (s: BState) => `${s.round}:${s.phase}`;

function deal(s: BState, seed: number): BState {
  const deck = shuffle(fullDeck(), rng(seed));
  const hands: Record<string, number[]> = {};
  s.seated.forEach((id, i) => (hands[id] = deck.slice(i * 3, i * 3 + 3)));
  return { ...s, hands, phase: 'reveal', revealed: [] };
}

/** Everyone shows their cards: compare, move chips. */
function settle(s: BState): BState {
  const info = Object.fromEntries(s.seated.map((id) => [id, evaluate(s.hands[id])]));
  const order = [...s.seated].sort((a, b) => info[b].key - info[a].key);
  const winner = order[0];
  const baTay = info[winner].baTay;
  const chips = { ...s.chips };
  const delta: Record<string, number> = Object.fromEntries(s.seated.map((id) => [id, 0]));
  for (const id of order.slice(1)) {
    const owed = Math.min(s.bets[id] * (baTay ? BA_TAY_MULT : 1), chips[id]);
    chips[id] -= owed;
    chips[winner] += owed;
    delta[id] -= owed;
    delta[winner] += owed;
  }
  const out = s.players.filter((id) => chips[id] <= 0);
  return { ...s, chips, out, revealed: [...s.seated], result: { order, winner, baTay, delta }, phase: 'result', endsAt: 0 };
}

/** True when this round was the last one of the match. */
export function isLast(s: BState): boolean {
  const left = s.players.filter((id) => !s.out.includes(id));
  return left.length < 2 || (s.cfg.rounds > 0 && s.round >= s.cfg.rounds);
}

function startRound(s: BState, now: number): BState {
  return {
    ...s,
    round: s.round + 1,
    phase: 'bet',
    seated: s.players.filter((id) => !s.out.includes(id)),
    bets: {},
    hands: {},
    revealed: [],
    result: null,
    endsAt: now + BET_MS,
  };
}

function placeBets(s: BState, bets: Record<string, number>, seed: number, now: number): BState {
  const withBets = { ...s, bets };
  if (!s.seated.every((id) => id in bets)) return withBets;
  return { ...deal(withBets, seed), endsAt: now + REVEAL_MS };
}

export function reduce(s: BState, a: BAction, id: string): BState {
  const seated = s.seated.includes(id);
  switch (a.type) {
    case 'arm':
      // Round 1 has no clock yet: the first screen to report starts it.
      if (s.endsAt !== 0 || s.phase !== 'bet') return s;
      return { ...s, endsAt: a.now + BET_MS };
    case 'bet': {
      if (s.phase !== 'bet') return s;
      if (!seated) throw new Error('not seated');
      if (id in s.bets) return s;
      const [lo, hi] = betRange(s, id);
      if (!Number.isFinite(a.amount) || a.amount < lo || a.amount > hi) throw new Error('bad bet');
      return placeBets(s, { ...s.bets, [id]: Math.round(a.amount) }, a.seed, a.now);
    }
    case 'reveal': {
      if (s.phase !== 'reveal' || !seated || s.revealed.includes(id)) return s;
      const revealed = [...s.revealed, id];
      const next = { ...s, revealed };
      return s.seated.every((p) => revealed.includes(p)) ? settle(next) : next;
    }
    case 'timeout': {
      if (a.key !== phaseKey(s) || s.endsAt === 0 || a.now < s.endsAt - GRACE_MS) return s;
      if (s.phase === 'bet') {
        // Whoever has not bet yet bets the minimum.
        const bets = { ...s.bets };
        for (const p of s.seated) if (!(p in bets)) bets[p] = betRange(s, p)[0];
        return placeBets(s, bets, a.seed, a.now);
      }
      if (s.phase === 'reveal') return settle(s);
      return s;
    }
    case 'next':
      if (s.phase !== 'result') return s;
      return isLast(s) ? { ...s, phase: 'end' } : startRound(s, a.now);
    case 'rematch': {
      if (s.phase !== 'end') return s;
      const fresh = initState(s.players, { rounds: s.cfg.rounds, chips: s.cfg.startChips, minBet: s.cfg.minBet, maxBet: s.cfg.maxBet });
      return { ...fresh, endsAt: a.now + BET_MS };
    }
  }
}
