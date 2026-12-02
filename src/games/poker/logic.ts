// Texas Hold'em, no-limit, chips only. Pure and deterministic: the dispatching screen supplies `seed` and `now`.
// Cards use the ids of games/cards/cards.ts (rank index 0..12 = 3,4,…,K,A,2; suit 0..3).
import { fullDeck, rankOf, rng, shuffle, suitOf } from '../cards/cards';

const GRACE_MS = 1500;
export type Street = 'preflop' | 'flop' | 'turn' | 'river';
export type Phase = 'idle' | 'bet' | 'result' | 'end';

export interface Settings {
  startChips: number;
  sb: number;
  bb: number;
  /** Hands per match; 0 = until one player is left. */
  hands: number;
  timerMs: number;
  /** Hints per match. */
  hints: number;
}
export interface Pot {
  amount: number;
  winners: string[];
  eligible: string[];
}
export interface Result {
  kind: 'fold' | 'showdown';
  pots: Pot[];
  /** Chips won minus chips put in, per player of the hand. */
  delta: Record<string, number>;
  /** Players whose cards are shown (those still in at the showdown). */
  shown: string[];
  /** Hand category per shown player (0 high card … 8 straight flush). */
  cats: Record<string, number>;
}

export interface PState {
  players: string[];
  chips: Record<string, number>;
  out: string[];
  phase: Phase;
  hand: number;
  seated: string[];
  button: string;
  sbId: string;
  bbId: string;
  street: Street;
  board: number[];
  deck: number[];
  hole: Record<string, number[]>;
  put: Record<string, number>;
  committed: Record<string, number>;
  folded: string[];
  allIn: string[];
  acted: string[];
  currentBet: number;
  minRaise: number;
  toAct: string;
  turnNo: number;
  endsAt: number;
  result: Result | null;
  hintsUsed: Record<string, number>;
  cfg: Settings;
}

export type PAction =
  | { type: 'deal'; seed: number; now: number }
  | { type: 'fold'; now: number }
  | { type: 'check'; now: number }
  | { type: 'call'; now: number }
  | { type: 'raise'; to: number; now: number }
  | { type: 'allin'; now: number }
  | { type: 'timeout'; turnNo: number; now: number }
  | { type: 'hint' };

// ── Hand evaluation ──
/** Poker rank 0 (2) … 12 (A). */
export const pr = (c: number) => (rankOf(c) + 1) % 13;
export const CAT_NAMES = ['highCard', 'pair', 'twoPair', 'trips', 'straight', 'flush', 'fullHouse', 'quads', 'straightFlush'];

export function eval5(cs: number[]): number {
  const r = cs.map(pr).sort((a, b) => b - a);
  const flush = cs.every((c) => suitOf(c) === suitOf(cs[0]));
  let straightHigh = -1;
  if (new Set(r).size === 5) {
    if (r[0] - r[4] === 4) straightHigh = r[0];
    else if (r[0] === 12 && r[1] === 3 && r[4] === 0) straightHigh = 3; // A-2-3-4-5
  }
  const count = new Map<number, number>();
  for (const x of r) count.set(x, (count.get(x) ?? 0) + 1);
  const groups = [...count.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const shape = groups.map((g) => g[1]).join('');
  let cat = 0;
  let tb = groups.map((g) => g[0]);
  if (straightHigh >= 0 && flush) { cat = 8; tb = [straightHigh]; }
  else if (shape === '41') cat = 7;
  else if (shape === '32') cat = 6;
  else if (flush) { cat = 5; tb = r; }
  else if (straightHigh >= 0) { cat = 4; tb = [straightHigh]; }
  else if (shape === '311') cat = 3;
  else if (shape === '221') cat = 2;
  else if (shape === '2111') cat = 1;
  else tb = r;
  return tb.reduce((a, x) => a * 13 + x, 0) * 13 ** (5 - tb.length) + cat * 13 ** 5;
}
export const catOf = (score: number) => Math.floor(score / 13 ** 5);

/** Best five-card hand out of up to seven cards. */
export function best(cards: number[]): number {
  let top = -1;
  const n = cards.length;
  if (n <= 5) return eval5(cards);
  const pick = (start: number, chosen: number[]) => {
    if (chosen.length === 5) { top = Math.max(top, eval5(chosen)); return; }
    for (let i = start; i < n; i++) pick(i + 1, [...chosen, cards[i]]);
  };
  pick(0, []);
  return top;
}

// ── Setup ──
const pickV = <T,>(v: unknown, allowed: T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);

export function initState(players: string[], o: Record<string, string | number> = {}): PState {
  const sb = pickV(Number(o.blind), [10, 25, 50], 10);
  const startChips = pickV(Number(o.chips), [1000, 2000, 5000], 1000);
  return {
    players,
    chips: Object.fromEntries(players.map((p) => [p, startChips])),
    out: [],
    phase: 'idle',
    hand: 0,
    seated: players,
    button: '',
    sbId: '',
    bbId: '',
    street: 'preflop',
    board: [],
    deck: [],
    hole: {},
    put: {},
    committed: {},
    folded: [],
    allIn: [],
    acted: [],
    currentBet: 0,
    minRaise: sb * 2,
    toAct: '',
    turnNo: 0,
    endsAt: 0,
    result: null,
    hintsUsed: {},
    cfg: {
      startChips,
      sb,
      bb: sb * 2,
      hands: pickV(Number(o.hands), [0, 10, 20], 10),
      timerMs: pickV(Number(o.timer), [0, 20_000, 30_000, 60_000], 0),
      hints: pickV(Number(o.hints), [0, 3, 99], 3),
    },
  };
}

export const pot = (s: PState) => Object.values(s.committed).reduce((a, b) => a + b, 0);
export const toCall = (s: PState, id: string) => Math.min(Math.max(0, s.currentBet - (s.put[id] ?? 0)), s.chips[id] ?? 0);
/** Smallest legal raise target (a short all-in is always allowed). */
export const minRaiseTo = (s: PState) => s.currentBet + s.minRaise;
export const maxRaiseTo = (s: PState, id: string) => (s.put[id] ?? 0) + (s.chips[id] ?? 0);

export function isLast(s: PState): boolean {
  return s.players.filter((p) => !s.out.includes(p)).length < 2 || (s.cfg.hands > 0 && s.hand >= s.cfg.hands);
}

// ── Engine (works on a private clone) ──
const canAct = (s: PState, p: string) => !s.folded.includes(p) && !s.allIn.includes(p);

function nextActor(s: PState, from: string): string {
  const n = s.seated.length;
  const i = s.seated.indexOf(from);
  for (let k = 1; k <= n; k++) {
    const p = s.seated[(i + k) % n];
    if (canAct(s, p)) return p;
  }
  return '';
}

function post(s: PState, p: string, amount: number) {
  const a = Math.min(amount, s.chips[p]);
  s.chips[p] -= a;
  s.put[p] = (s.put[p] ?? 0) + a;
  s.committed[p] = (s.committed[p] ?? 0) + a;
  if (s.chips[p] === 0 && !s.allIn.includes(p)) s.allIn.push(p);
}

function dealStreet(s: PState) {
  if (s.street === 'preflop') { s.board.push(...s.deck.splice(0, 3)); s.street = 'flop'; }
  else if (s.street === 'flop') { s.board.push(...s.deck.splice(0, 1)); s.street = 'turn'; }
  else if (s.street === 'turn') { s.board.push(...s.deck.splice(0, 1)); s.street = 'river'; }
}

function finish(s: PState, result: Result) {
  for (const p of s.seated) {
    const won = result.pots.reduce((a, pt) => a + (pt.winners.includes(p) ? Math.floor(pt.amount / pt.winners.length) + extra(s, pt, p) : 0), 0);
    s.chips[p] += won;
    result.delta[p] = won - (s.committed[p] ?? 0);
  }
  s.out = s.players.filter((p) => s.chips[p] <= 0);
  s.result = result;
  s.phase = 'result';
  s.toAct = '';
  s.endsAt = 0;
  s.turnNo++;
}
/** The odd chip of a split pot goes to the winner(s) closest after the button. */
function extra(s: PState, pt: Pot, p: string): number {
  const rem = pt.amount % pt.winners.length;
  if (!rem) return 0;
  const n = s.seated.length;
  const b = s.seated.indexOf(s.button);
  const order = pt.winners.slice().sort((x, y) => ((s.seated.indexOf(x) - b + n) % n) - ((s.seated.indexOf(y) - b + n) % n));
  return order.indexOf(p) < rem ? 1 : 0;
}

function showdown(s: PState) {
  while (s.street !== 'river') dealStreet(s);
  const alive = s.seated.filter((p) => !s.folded.includes(p));
  const score = Object.fromEntries(alive.map((p) => [p, best([...s.hole[p], ...s.board])]));
  const levels = [...new Set(Object.values(s.committed).filter((v) => v > 0))].sort((a, b) => a - b);
  const pots: Pot[] = [];
  let prev = 0;
  let carry = 0;
  for (const L of levels) {
    const contributors = s.seated.filter((p) => (s.committed[p] ?? 0) >= L);
    const amount = (L - prev) * contributors.length + carry;
    prev = L;
    const eligible = contributors.filter((p) => !s.folded.includes(p));
    if (!eligible.length) { carry = amount; continue; }
    carry = 0;
    const top = Math.max(...eligible.map((p) => score[p]));
    pots.push({ amount, winners: eligible.filter((p) => score[p] === top), eligible });
  }
  if (carry && pots.length) pots[pots.length - 1].amount += carry;
  finish(s, { kind: 'showdown', pots, delta: {}, shown: alive, cats: Object.fromEntries(alive.map((p) => [p, catOf(score[p])])) });
}

/** After every action: end the hand, move to the next street or hand the turn on. */
function progress(s: PState, from: string, now: number) {
  const alive = s.seated.filter((p) => !s.folded.includes(p));
  if (alive.length === 1) {
    const w = alive[0];
    finish(s, { kind: 'fold', pots: [{ amount: pot(s), winners: [w], eligible: [w] }], delta: {}, shown: [], cats: {} });
    return;
  }
  const act = alive.filter((p) => !s.allIn.includes(p));
  const complete =
    act.length === 0 ||
    act.every((p) => s.acted.includes(p) && (s.put[p] ?? 0) === s.currentBet) ||
    (act.length === 1 && (s.put[act[0]] ?? 0) >= s.currentBet);
  if (!complete) {
    s.toAct = nextActor(s, from);
  } else if (s.street === 'river' || act.length <= 1) {
    showdown(s);
    return;
  } else {
    dealStreet(s);
    s.put = {};
    s.currentBet = 0;
    s.minRaise = s.cfg.bb;
    s.acted = [];
    s.toAct = nextActor(s, s.button);
  }
  s.turnNo++;
  s.endsAt = s.cfg.timerMs ? now + s.cfg.timerMs : 0;
}

function startHand(s: PState, seed: number, now: number) {
  s.hand++;
  s.seated = s.players.filter((p) => !s.out.includes(p));
  if (!s.button) s.button = s.seated[0];
  else {
    const i = s.players.indexOf(s.button);
    for (let k = 1; k <= s.players.length; k++) {
      const p = s.players[(i + k) % s.players.length];
      if (s.seated.includes(p)) { s.button = p; break; }
    }
  }
  const n = s.seated.length;
  const b = s.seated.indexOf(s.button);
  s.sbId = n === 2 ? s.button : s.seated[(b + 1) % n];
  s.bbId = s.seated[(s.seated.indexOf(s.sbId) + 1) % n];
  const deck = shuffle(fullDeck(), rng(seed));
  s.hole = Object.fromEntries(s.seated.map((p, i) => [p, deck.slice(i * 2, i * 2 + 2)]));
  s.deck = deck.slice(n * 2);
  s.board = [];
  s.street = 'preflop';
  s.put = {};
  s.committed = {};
  s.folded = [];
  s.allIn = [];
  s.acted = [];
  s.result = null;
  s.phase = 'bet';
  post(s, s.sbId, s.cfg.sb);
  post(s, s.bbId, s.cfg.bb);
  s.currentBet = Math.max(...Object.values(s.put));
  s.minRaise = s.cfg.bb;
  progress(s, s.bbId, now);
}

export function reduce(state: PState, a: PAction, id: string): PState {
  if (a.type === 'hint') {
    if (!state.players.includes(id) || (state.hintsUsed[id] ?? 0) >= state.cfg.hints) return state;
    return { ...state, hintsUsed: { ...state.hintsUsed, [id]: (state.hintsUsed[id] ?? 0) + 1 } };
  }
  if (a.type === 'deal') {
    if (!state.players.includes(id)) throw new Error('not seated');
    if (state.phase === 'idle') { const s = structuredClone(state); startHand(s, a.seed, a.now); return s; }
    if (state.phase === 'result') {
      const s = structuredClone(state);
      if (isLast(s)) s.phase = 'end';
      else startHand(s, a.seed, a.now);
      return s;
    }
    if (state.phase === 'end') {
      const fresh = initState(state.players, { chips: state.cfg.startChips, blind: state.cfg.sb, hands: state.cfg.hands, timer: state.cfg.timerMs, hints: state.cfg.hints });
      startHand(fresh, a.seed, a.now);
      return fresh;
    }
    return state;
  }
  if (state.phase !== 'bet') return state;

  let actor = id;
  if (a.type === 'timeout') {
    if (a.turnNo !== state.turnNo || state.endsAt === 0 || a.now < state.endsAt - GRACE_MS) return state;
    actor = state.toAct;
  } else if (id !== state.toAct) {
    return state; // not your turn (or a stale click)
  }

  const s = structuredClone(state);
  const owe = Math.max(0, s.currentBet - (s.put[actor] ?? 0));
  const now = 'now' in a ? a.now : 0;
  const type = a.type === 'timeout' ? (owe === 0 ? 'check' : 'fold') : a.type;

  switch (type) {
    case 'fold':
      s.folded.push(actor);
      break;
    case 'check':
      if (owe > 0) throw new Error('cannot check');
      break;
    case 'call':
      if (owe === 0) throw new Error('nothing to call');
      post(s, actor, owe);
      break;
    case 'allin':
    case 'raise': {
      const max = (s.put[actor] ?? 0) + s.chips[actor];
      const to = type === 'allin' ? max : (a as { to: number }).to;
      if (!Number.isInteger(to) || to > max) throw new Error('bad raise');
      if (to <= s.currentBet) {
        if (to !== max || owe === 0) throw new Error('bad raise'); // only an all-in may be a short call
        post(s, actor, owe);
        break;
      }
      if (to < s.currentBet + s.minRaise && to !== max) throw new Error('raise too small');
      const size = to - s.currentBet;
      post(s, actor, to - (s.put[actor] ?? 0));
      if (size >= s.minRaise) s.minRaise = size;
      s.currentBet = to;
      s.acted = [];
      break;
    }
  }
  if (!s.acted.includes(actor)) s.acted.push(actor);
  progress(s, actor, now);
  return s;
}

// ── Hints (local maths, no AI): equity by simulation, then a simple pot-odds suggestion ──
export interface Hint {
  equity: number;
  move: 'fold' | 'check' | 'call' | 'raise';
}
export function suggest(s: PState, id: string, seed = 1, sims = 300): Hint | null {
  const mine = s.hole[id];
  if (!mine || s.phase !== 'bet') return null;
  const opps = s.seated.filter((p) => p !== id && !s.folded.includes(p)).length;
  if (!opps) return null;
  const known = new Set([...mine, ...s.board]);
  const rest = fullDeck().filter((c) => !known.has(c));
  const rand = rng(seed);
  let wins = 0;
  for (let i = 0; i < sims; i++) {
    const d = shuffle(rest, rand);
    const board = [...s.board, ...d.slice(opps * 2, opps * 2 + 5 - s.board.length)];
    const me = best([...mine, ...board]);
    let share = 1;
    for (let o = 0; o < opps; o++) {
      const sc = best([d[o * 2], d[o * 2 + 1], ...board]);
      if (sc > me) { share = 0; break; }
      if (sc === me) share = share === 0 ? 0 : share / 2;
    }
    wins += share;
  }
  const equity = wins / sims;
  const owe = toCall(s, id);
  const need = owe / (pot(s) + owe || 1);
  let move: Hint['move'];
  if (owe === 0) move = equity > 0.6 ? 'raise' : 'check';
  else if (equity > Math.max(0.7, need + 0.25)) move = 'raise';
  else if (equity > need + 0.05) move = 'call';
  else move = 'fold';
  return { equity, move };
}
