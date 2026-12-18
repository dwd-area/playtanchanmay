// Shared engine for "shedding" games where you play cards until your hand is empty: Tiến lên and Sâm lốc.
// Rules that differ live in rules.ts (by variant); this file runs the table: deal, turns, tricks, passing, scoring.
import { fullDeck, rng, shuffle, sortCards, rankOf } from './cards';
import { applySwap, makeOffer, makePeek, newDevil, settleTrial, MAX_TAKEN, PEEK_CHANCE, type DevilOffer, type DevilState, type Trial } from './devil';
import { beats, candidatePlays, classify, instantWin, isChopOfTwo, type Combo, type InstantWin, type Variant } from './rules';

const GRACE_MS = 1500; // tolerance for clock differences between players
export const SAM_POINTS = 10;
/** Sâm lốc: a chopped 2 is worth 10 points per player at the table (40 with 4 players). */
export const chopPoints = (players: number) => SAM_POINTS * players;

export type Phase = 'idle' | 'declare' | 'play' | 'result' | 'end';

export interface Settings {
  /** Games per match; 0 = keep playing. */
  games: number;
  /** Turn timer in ms; 0 = off. */
  timerMs: number;
  /** Tiến lên: a hand that wins on the spot (four 2s, a 3-to-A run, six pairs). */
  instant: boolean;
  /** Hints a player may ask for per game. */
  hints: number;
  /** Check that plays are legal. Off = anything goes (for a future AI referee). */
  strict: boolean;
}

export type ResultKind = 'normal' | 'instant' | 'chop' | 'samOk' | 'samFail';
export interface Result {
  kind: ResultKind;
  /** Order of finishing, best first (normal / instant). */
  order: string[];
  /** Who won / who lost / who chopped or beat the caller (depending on kind). */
  winner?: string;
  loser?: string;
  reason?: InstantWin;
  delta: Record<string, number>;
  /** Sâm lốc: the butler's verdict on the devil's cheaters (fines are already in `delta`). */
  trial?: Trial;
}

export interface Play {
  by: string;
  cards: number[];
  combo: Combo;
}

export interface CState {
  variant: Variant;
  players: string[];
  hands: Record<string, number[]>;
  phase: Phase;
  /** Whose turn it is. */
  turn: string;
  /** Increases at every turn so that stale time-outs are ignored. */
  turnNo: number;
  endsAt: number;
  trick: Play | null;
  passed: string[];
  finished: string[];
  /** Tiến lên: the card the very first play must contain (the lowest card dealt). */
  mustInclude: number | null;
  /** Sâm lốc: who called báo sâm, and who has declined so far. */
  declarer: string | null;
  declined: string[];
  firstLeader: string;
  result: Result | null;
  scores: Record<string, number>;
  games: number;
  hintsUsed: Record<string, number>;
  /** Sâm lốc only: the secret devil and its offers (see devil.ts). */
  devil?: DevilState;
  cfg: Settings;
}

export type CAction =
  | { type: 'deal'; seed: number; now: number }
  | { type: 'declare'; sam: boolean; now: number }
  | { type: 'play'; cards: number[]; now: number }
  | { type: 'pass'; now: number }
  | { type: 'timeout'; turnNo: number; now: number }
  | { type: 'hint' }
  /** Sâm lốc: answer the devil's offer. */
  | { type: 'devil'; accept: boolean };

type CoreAction = Exclude<CAction, { type: 'devil' }>;

const pick = <T,>(v: unknown, allowed: T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);

export function initState(variant: Variant, players: string[], o: Record<string, string | number> = {}): CState {
  return {
    variant,
    players,
    hands: Object.fromEntries(players.map((p) => [p, []])),
    phase: 'idle',
    turn: players[0] ?? '',
    turnNo: 0,
    endsAt: 0,
    trick: null,
    passed: [],
    finished: [],
    mustInclude: null,
    declarer: null,
    declined: [],
    firstLeader: '',
    result: null,
    scores: Object.fromEntries(players.map((p) => [p, 0])),
    games: 0,
    hintsUsed: {},
    cfg: {
      games: pick(Number(o.games), [0, 1, 3, 5], 3),
      timerMs: pick(Number(o.timer), [0, 20_000, 30_000, 60_000], 0),
      instant: variant === 'tienlen' && o.instant !== 'off',
      hints: pick(Number(o.hints), [0, 3, 99], 3),
      strict: o.strict !== 'off',
    },
  };
}

/** Points for finishing in place `i` (0 = first) among `n` players: +(n-1), …, -(n-1). */
export const placePoints = (i: number, n: number) => n - 1 - 2 * i;

export const handSize = (v: Variant) => (v === 'tienlen' ? 13 : 10);
export const minPlayersFor = (v: Variant) => 2;
export const maxPlayersFor = (v: Variant) => (v === 'tienlen' ? 4 : 5);

const active = (s: CState) => s.players.filter((p) => s.hands[p].length > 0);
const timerFor = (s: CState, now: number) => (s.cfg.timerMs ? now + s.cfg.timerMs : 0);
const orderAfter = (s: CState, id: string) => {
  const i = s.players.indexOf(id);
  return [...s.players.slice(i + 1), ...s.players.slice(0, i + 1)];
};

function addScores(s: CState, delta: Record<string, number>): Record<string, number> {
  const scores = { ...s.scores };
  for (const [id, d] of Object.entries(delta)) scores[id] = (scores[id] ?? 0) + d;
  return scores;
}

function endGame(s: CState, result: Result): CState {
  const games = s.games;
  const over = s.cfg.games > 0 && games >= s.cfg.games;
  return { ...s, result, scores: addScores(s, result.delta), phase: over ? 'end' : 'result', trick: null, passed: [], endsAt: 0, turnNo: s.turnNo + 1 };
}

const normalResult = (s: CState, order: string[]): Result => ({
  kind: 'normal',
  order,
  winner: order[0],
  delta: Object.fromEntries(order.map((id, i) => [id, placePoints(i, order.length)])),
});

function deal(s: CState, seed: number, now: number): CState {
  const n = s.players.length;
  if (n < 2) throw new Error('need more players');
  const base = s.phase === 'end' ? { ...s, scores: Object.fromEntries(s.players.map((p) => [p, 0])), games: 0 } : s;
  const rand = rng(seed);
  const cards = shuffle(fullDeck(), rand);
  const size = handSize(s.variant);
  const hands: Record<string, number[]> = {};
  s.players.forEach((id, i) => (hands[id] = sortCards(cards.slice(i * size, (i + 1) * size))));
  const games = base.games + 1;
  let next: CState = {
    ...base,
    hands,
    games,
    trick: null,
    passed: [],
    finished: [],
    declarer: null,
    declined: [],
    result: null,
    hintsUsed: {},
  };

  if (s.variant === 'tienlen') {
    // The holder of the lowest card dealt (3♠ when all 52 cards are in play) always leads and must play it first.
    const lowest = Math.min(...Object.values(hands).flat());
    const leader = s.players.find((p) => hands[p].includes(lowest))!;
    next = { ...next, mustInclude: lowest, firstLeader: leader, turn: leader };
    if (next.cfg.instant) {
      for (const id of s.players) {
        const reason = instantWin(hands[id]);
        if (reason) {
          const delta = Object.fromEntries(s.players.map((p) => [p, p === id ? n - 1 : -1]));
          return endGame(next, { kind: 'instant', order: [id, ...s.players.filter((p) => p !== id)], winner: id, reason, delta });
        }
      }
    }
    return { ...next, phase: 'play', turnNo: s.turnNo + 1, endsAt: timerFor(next, now) };
  }

  // Sâm lốc: first game starts with a random player, later games with the last winner.
  const last = s.result?.winner;
  const leader = games === 1 || !last || !s.players.includes(last) ? s.players[Math.floor(rand() * n)] : last;
  return { ...next, mustInclude: null, firstLeader: leader, turn: leader, phase: 'declare', turnNo: s.turnNo + 1, endsAt: 0 };
}

/** The next player to act after `from` has played or passed, or null if the trick is over. */
function nextInTrick(s: CState, from: string): string | null {
  const holder = s.trick?.by;
  const act = new Set(active(s));
  for (const id of orderAfter(s, from)) {
    if (id === holder) return null; // got back to the holder: everybody else passed
    if (act.has(id) && !s.passed.includes(id)) return id;
  }
  return null;
}

/** After a play or a pass: move on to the next turn, or finish the trick or the game. */
function advance(s: CState, from: string, now: number): CState {
  const act = active(s);
  if (act.length <= 1) {
    const order = [...s.finished, ...act];
    return endGame(s, normalResult(s, order));
  }
  const nxt = s.trick ? nextInTrick(s, from) : null;
  if (nxt) return { ...s, turn: nxt, turnNo: s.turnNo + 1, endsAt: timerFor(s, now) };
  // Trick over: the holder leads again; if the holder went out, the next player still in leads.
  const holder = s.trick!.by;
  const leader = s.hands[holder].length ? holder : orderAfter(s, holder).find((id) => s.hands[id].length)!;
  return { ...s, trick: null, passed: [], turn: leader, turnNo: s.turnNo + 1, endsAt: timerFor(s, now) };
}

function play(s: CState, pid: string, cards: number[], now: number): CState {
  const hand = s.hands[pid];
  if (!cards.length || new Set(cards).size !== cards.length || !cards.every((c) => hand.includes(c))) throw new Error('not your cards');
  let combo = classify(cards, s.variant);
  if (s.cfg.strict) {
    if (!combo) throw new Error('not a legal play');
    if (s.trick && !beats(s.trick.combo, combo, s.variant)) throw new Error('does not beat');
    if (s.mustInclude !== null && !cards.includes(s.mustInclude)) throw new Error('must include the lowest card');
  }
  combo ??= { kind: 'free', len: cards.length, rank: rankOf(Math.max(...cards)), top: Math.max(...cards) };

  const prev = s.trick;
  const left = hand.filter((c) => !cards.includes(c));
  let next: CState = {
    ...s,
    hands: { ...s.hands, [pid]: left },
    trick: { by: pid, cards: sortCards(cards), combo },
    mustInclude: null,
    finished: left.length ? s.finished : [...s.finished, pid],
  };

  if (s.variant === 'samloc' && prev && prev.by !== pid) {
    // Chopping a 2 ends the game at once.
    if (s.cfg.strict && isChopOfTwo(prev.combo, combo)) {
      const pts = chopPoints(s.players.length);
      const delta = Object.fromEntries(s.players.map((p) => [p, p === pid ? pts : p === prev.by ? -pts : 0]));
      return endGame(next, { kind: 'chop', order: [], winner: pid, loser: prev.by, delta });
    }
    // Beating a báo sâm caller's play ends the game: the caller pays.
    if (s.declarer && prev.by === s.declarer) {
      const delta = Object.fromEntries(s.players.map((p) => [p, p === pid ? SAM_POINTS : p === s.declarer ? -SAM_POINTS : 0]));
      return endGame(next, { kind: 'samFail', order: [], winner: pid, loser: s.declarer, delta });
    }
  }
  // The caller got rid of every card without being beaten.
  if (s.variant === 'samloc' && s.declarer === pid && !left.length) {
    const delta = Object.fromEntries(s.players.map((p) => [p, p === pid ? SAM_POINTS * (s.players.length - 1) : -SAM_POINTS]));
    return endGame(next, { kind: 'samOk', order: [pid], winner: pid, delta });
  }
  // Sâm lốc: the game ends as soon as someone is out of cards. Everyone else pays one point per card left, and the winner collects them all.
  if (s.variant === 'samloc' && !left.length) {
    const others = s.players.filter((p) => p !== pid);
    const pay = Object.fromEntries(others.map((p) => [p, -next.hands[p].length]));
    const delta = { ...pay, [pid]: others.reduce((sum, p) => sum + next.hands[p].length, 0) };
    const order = [pid, ...others.sort((a, b) => next.hands[a].length - next.hands[b].length)];
    return endGame(next, { kind: 'normal', order, winner: pid, delta });
  }
  return advance(next, pid, now);
}

function reduceCore(s: CState, a: CoreAction, pid: string): CState {
  if (!s.players.includes(pid)) throw new Error('not a player');

  switch (a.type) {
    case 'deal':
      if (s.phase !== 'idle' && s.phase !== 'result' && s.phase !== 'end') throw new Error('game running');
      return deal(s, a.seed, a.now);

    case 'declare': {
      if (s.phase !== 'declare') throw new Error('not declaring');
      if (a.sam) return { ...s, declarer: pid, phase: 'play', turn: pid, turnNo: s.turnNo + 1, endsAt: timerFor(s, a.now) };
      const declined = s.declined.includes(pid) ? s.declined : [...s.declined, pid];
      if (declined.length < s.players.length) return { ...s, declined };
      return { ...s, declined, phase: 'play', turn: s.firstLeader, turnNo: s.turnNo + 1, endsAt: timerFor(s, a.now) };
    }

    case 'play':
      if (s.phase !== 'play' || pid !== s.turn) throw new Error('not your turn');
      return play(s, pid, a.cards, a.now);

    case 'pass': {
      if (s.phase !== 'play' || pid !== s.turn || !s.trick) throw new Error('cannot pass');
      if (s.declarer === pid) throw new Error('caller cannot pass'); // unreachable: the caller only leads
      return advance({ ...s, passed: [...s.passed, pid] }, pid, a.now);
    }

    case 'timeout': {
      if (s.phase !== 'play' || !s.endsAt || a.turnNo !== s.turnNo || a.now < s.endsAt - GRACE_MS) throw new Error('not yet');
      // Time is up: pass, or if leading, play the lowest card (the required one on the very first play).
      if (s.trick) return advance({ ...s, passed: [...s.passed, s.turn] }, s.turn, a.now);
      const lead = s.mustInclude ?? Math.min(...s.hands[s.turn]);
      return play({ ...s, turnNo: s.turnNo }, s.turn, [lead], a.now);
    }

    case 'hint': {
      if (s.phase !== 'play' || s.cfg.hints === 0 || (s.hintsUsed[pid] ?? 0) >= s.cfg.hints) throw new Error('no hints left');
      return { ...s, hintsUsed: { ...s.hintsUsed, [pid]: (s.hintsUsed[pid] ?? 0) + 1 } };
    }
  }
}

/** A legal play for `pid` to suggest (the cheapest one), or null to suggest passing. Pure helper for the hint button. */
export function suggestPlay(s: CState, pid: string): number[] | null {
  const hand = s.hands[pid] ?? [];
  const plays = candidatePlays(hand, s.variant)
    .map((cards) => ({ cards, combo: classify(cards, s.variant) }))
    .filter((p): p is { cards: number[]; combo: Combo } => !!p.combo)
    .filter((p) => (s.mustInclude === null || p.cards.includes(s.mustInclude)) && (!s.trick || beats(s.trick.combo, p.combo, s.variant)));
  if (!plays.length) return null;
  const cost = (p: { cards: number[]; combo: Combo }) => p.combo.rank * 10 + (s.trick && p.combo.kind !== s.trick.combo.kind ? 500 : 0) - (s.trick ? 0 : p.cards.length * 3) + (p.combo.kind === 'quad' || p.combo.kind === 'dpairs' ? 200 : 0);
  return plays.sort((a, b) => cost(a) - cost(b))[0].cards;
}

// ── The devil layer (Sâm lốc only). Tiến lên never touches it. ──

const handCards = (s: CState) => new Set(Object.values(s.hands).flat());

/** Cards the devil may hand out: undealt or already played, and not in any hand or on the table. */
function pool(s: CState): number[] {
  const d = s.devil!;
  const busy = handCards(s);
  for (const c of s.trick?.cards ?? []) busy.add(c);
  return [...new Set([...d.stock, ...d.played])].filter((c) => !busy.has(c));
}

/** After every action: count plays, retire stale offers, make a new offer when one is due, and hold the butler's trial at the end. */
function devilStep(prev: CState, next: CState, deal: boolean, seed = 0): CState {
  if (next.variant !== 'samloc') return next;
  if (deal) {
    const dealt = handCards(next);
    const stock = Array.from({ length: 52 }, (_, i) => i).filter((c) => !dealt.has(c));
    const halos = prev.phase === 'end' ? {} : prev.devil?.halos ?? {};
    return { ...next, devil: newDevil(seed, next.players, stock, halos) };
  }
  let d = next.devil;
  if (!d) return next;

  // Cards that left a hand were played.
  const played: number[] = [];
  for (const p of next.players) for (const c of prev.hands[p] ?? []) if (!next.hands[p].includes(c)) played.push(c);
  if (played.length) d = { ...d, plays: d.plays + 1, played: [...d.played, ...played] };

  // An offer lasts for one turn: playing or passing without answering counts as a no.
  if (d.offer && next.turnNo !== prev.turnNo) d = { ...d, offer: null };

  if (next.phase === 'play' && !d.offer) {
    const who = next.turn;
    const hand = next.hands[who] ?? [];
    const i = d.slots.findIndex((sl) => !sl.done && sl.to === who && sl.after <= d!.plays);
    if (i >= 0 && hand.length >= 3 && next.declarer !== who && next.finished.indexOf(who) < 0) {
      const taken = d.cheats.filter((c) => c.by === who).length;
      const slots = d.slots.map((sl, k) => (k === i ? { ...sl, done: true } : sl));
      d = { ...d, slots };
      if (taken < MAX_TAKEN) {
        const draft = { ...next, devil: d };
        const rand = rng((d.seed + 1000 + d.made) >>> 0);
        const peekFirst = rand() < PEEK_CHANCE;
        const swap = (): DevilOffer | null => {
          const o = makeOffer(hand, pool(draft), rand);
          return o && { kind: 'swap', to: who, ...o };
        };
        const peek = (): DevilOffer | null => {
          const o = makePeek(next.hands, who, rand);
          return o && { kind: 'peek', to: who, trap: false, ...o };
        };
        const offer = peekFirst ? peek() ?? swap() : swap() ?? peek();
        if (offer) d = { ...d, made: d.made + 1, offer, offered: d.offered.includes(who) ? d.offered : [...d.offered, who] };
      }
    }
  }

  let out: CState = { ...next, devil: d };
  if (next.result && !prev.result) {
    const trial = settleTrial(d, next.players);
    const delta = { ...next.result.delta };
    const scores = { ...next.scores };
    for (const [id, fine] of Object.entries(trial.fines)) {
      delta[id] = (delta[id] ?? 0) - fine;
      scores[id] = (scores[id] ?? 0) - fine;
    }
    const halos = { ...d.halos };
    for (const id of trial.saints) halos[id] = (halos[id] ?? 0) + 1;
    out = { ...out, scores, result: { ...next.result, delta, trial }, devil: { ...d, offer: null, halos } };
  }
  return out;
}

export function reduceState(s: CState, a: CAction, pid: string): CState {
  if (a.type === 'devil') {
    const d = s.devil;
    if (!d?.offer || d.offer.to !== pid || s.phase !== 'play') throw new Error('no offer');
    const offer = d.offer;
    if (!a.accept) return { ...s, devil: { ...d, offer: null } };
    if (offer.kind === 'peek') {
      if (!offer.cards.every((c) => s.hands[offer.of]?.includes(c))) throw new Error('offer is stale');
      return { ...s, devil: { ...d, offer: null, cheats: [...d.cheats, { kind: 'peek', by: pid, of: offer.of, cards: offer.cards }] } };
    }
    const { out, get, trap } = offer;
    const hand = s.hands[pid];
    if (!hand.includes(out) || !pool(s).includes(get)) throw new Error('offer is stale');
    return {
      ...s,
      hands: { ...s.hands, [pid]: applySwap(hand, out, get) },
      devil: {
        ...d,
        offer: null,
        stock: sortCards([...d.stock.filter((c) => c !== get), out]),
        played: d.played.filter((c) => c !== get),
        cheats: [...d.cheats, { kind: 'swap', by: pid, out, get, trap }],
      },
    };
  }
  const next = reduceCore(s, a, pid);
  return devilStep(s, next, a.type === 'deal', a.type === 'deal' ? a.seed : 0);
}
