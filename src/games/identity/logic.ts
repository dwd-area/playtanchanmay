import { QSETS } from './questions';

export const MIN_PLAYERS = 6;
export const MAX_PLAYERS = 7;
export const MAX_ROUNDS = 5;
export const ANSWER_MS = 90_000;
export const PREDICT_MS = 60_000;
const GRACE_MS = 1500; // tolerance for clock differences between players

export type Mode = 'classic' | 'agent' | 'chaos' | 'duel' | 'duelAgent' | 'duelChaos';
export const MODE_LIST: Mode[] = ['classic', 'agent', 'chaos', 'duel', 'duelAgent', 'duelChaos'];
/** teams = how many normal identities (A, B, C); da = how many double agents. */
export const MODES: Record<Mode, { teams: 2 | 3; da: 0 | 2 | 3 }> = {
  classic: { teams: 3, da: 0 },
  agent: { teams: 3, da: 2 },
  chaos: { teams: 3, da: 3 },
  duel: { teams: 2, da: 0 },
  duelAgent: { teams: 2, da: 2 },
  duelChaos: { teams: 2, da: 3 },
};
export const LABELS = ['A', 'B', 'C'] as const;

export type Phase = 'lobby' | 'reveal' | 'answer' | 'debate' | 'predict' | 'result' | 'end';
/** 't0' = team A, 't1' = team B, 't2' = team C, 'da' = the double agents. */
export type Winner = 't0' | 't1' | 't2' | 'da';

export interface Settings {
  debateMs: number;
  mode: Mode | 'random';
}

export interface IState {
  players: string[];
  mode: Mode | null;
  teams: number;
  /** Identities each player holds: one for a normal player, two (different) for a double agent. 0 = A, 1 = B, 2 = C. */
  ids: Record<string, number[]>;
  seed: number;
  usedSets: number[];
  /** Index into QSETS for this round. */
  set: number;
  phase: Phase;
  round: number;
  endsAt: number;
  ready: string[];
  answers: Record<string, { text: string; qi: number }>;
  /** The answers as published to everybody (random order, no questions). */
  shown: { id: string; text: string }[];
  /** Locked predictions of this round. Kept at the end so they can be revealed. */
  picks: Record<string, string[]>;
  winners: Winner[];
  /** Players who left the room. They no longer hold the game up. */
  gone: string[];
  games: number;
  cfg: Settings;
}

// `now` and `seed` come from the dispatching client so that `reduce` stays pure.
export type IAction =
  | { type: 'deal'; seed: number }
  | { type: 'ready'; now: number }
  | { type: 'answer'; text: string; qi: number; now: number }
  | { type: 'lock'; picks: string[]; now: number }
  | { type: 'timeup'; now: number }
  | { type: 'next'; seed: number; now: number }
  | { type: 'drop'; id: string; now: number };

const oneOf = <T,>(v: unknown, allowed: T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);

export const init = (seats: string[], o: Record<string, string | number> = {}): IState => ({
  players: seats,
  mode: null,
  teams: 0,
  ids: {},
  seed: 0,
  usedSets: [],
  set: 0,
  phase: 'lobby',
  round: 0,
  endsAt: 0,
  ready: [],
  answers: {},
  shown: [],
  picks: {},
  winners: [],
  gone: [],
  games: 0,
  cfg: {
    debateMs: oneOf(Number(o.debate), [180_000, 240_000], 240_000),
    mode: oneOf<Mode | 'random'>(o.mode as Mode | 'random', ['random', ...MODE_LIST], 'random'),
  },
});

// Small seeded generator so that dealing is the same on every client.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const holds = (ids: Record<string, number[]>, id: string, team: number) => ids[id].includes(team);
const isPure = (ids: Record<string, number[]>, id: string) => ids[id].length === 1;

/** Every identity needs at least 2 holders (double agents count) and at least 1 normal player. */
export function validIds(players: string[], ids: Record<string, number[]>, teams: number): boolean {
  for (let t = 0; t < teams; t++) {
    const holders = players.filter((p) => holds(ids, p, t)).length;
    const pure = players.filter((p) => isPure(ids, p) && ids[p][0] === t).length;
    if (holders < 2 || pure < 1) return false;
  }
  return true;
}

/** Random identities for a mode. With three teams the double agents carry different pairs (AB, BC, CA); with two teams they all carry A and B. */
export function makeIds(players: string[], mode: Mode, rand: () => number): Record<string, number[]> {
  const { teams, da } = MODES[mode];
  const build = (pureTeam: (i: number) => number, order: string[]) => {
    const ids: Record<string, number[]> = {};
    const pairs = shuffle([[0, 1], [1, 2], [0, 2]], rand);
    order.forEach((id, i) => {
      ids[id] = i < da ? (teams === 2 ? [0, 1] : [...pairs[i]]) : [pureTeam(i)];
    });
    return ids;
  };
  for (let tries = 0; tries < 200; tries++) {
    const ids = build(() => Math.floor(rand() * teams), shuffle(players, rand));
    if (validIds(players, ids, teams)) return ids;
  }
  // Round-robin is always valid, so this never fails.
  return build((i) => (i - da) % teams, shuffle(players, rand));
}

/** The players this person has to name exactly: the others who hold their identity, or the other double agents. */
export function targetOf(s: Pick<IState, 'players' | 'ids'>, id: string): string[] {
  if (!s.ids[id]) return [];
  if (s.ids[id].length === 2) return s.players.filter((p) => p !== id && s.ids[p].length === 2);
  return s.players.filter((p) => p !== id && s.ids[p].includes(s.ids[id][0]));
}

export const groupSize = (s: Pick<IState, 'players' | 'ids'>, team: number) => s.players.filter((p) => s.ids[p].includes(team)).length;
export const agentCount = (s: Pick<IState, 'players' | 'ids'>) => s.players.filter((p) => s.ids[p].length === 2).length;
export const questionsFor = (s: Pick<IState, 'ids' | 'set'>, id: string): string[] => (s.ids[id] ?? []).map((t) => QSETS[s.set].q[t]);

/** First round in which a team with this many normal players can win. */
export const teamStart = (pure: number) => (pure >= 2 ? 1 : 2);
/** First round in which the double agents can win. */
export const agentStart = (n: number) => (n >= 3 ? 2 : 3);

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/** Who has completed their mission this round. Only teams that have reached their start round count. */
export function evaluate(s: IState): Winner[] {
  const out: Winner[] = [];
  const live = (id: string) => !s.gone.includes(id);
  const ok = (id: string) => same(s.picks[id] ?? [], targetOf(s, id));
  for (let t = 0; t < s.teams; t++) {
    const pure = s.players.filter((p) => isPure(s.ids, p) && s.ids[p][0] === t);
    if (s.round < teamStart(pure.length)) continue;
    const need = pure.filter(live);
    if (need.length > 0 && need.every(ok)) out.push(`t${t}` as Winner);
  }
  const agents = s.players.filter((p) => s.ids[p].length === 2);
  if (agents.length >= 2 && s.round >= agentStart(agents.length)) {
    const need = agents.filter(live);
    if (need.length > 0 && need.every(ok)) out.push('da');
  }
  return out;
}

function pickSet(used: number[], rand: () => number): { set: number; used: number[] } {
  let u = used.length >= QSETS.length ? [] : used;
  const free = QSETS.map((_, i) => i).filter((i) => !u.includes(i));
  const set = free[Math.floor(rand() * free.length)];
  u = [...u, set];
  return { set, used: u };
}

function deal(s: IState, seed: number): IState {
  if (s.players.length < MIN_PLAYERS || s.players.length > MAX_PLAYERS) throw new Error('need 6 or 7 players');
  const rand = rng(seed);
  const mode = s.cfg.mode === 'random' ? MODE_LIST[Math.floor(rand() * MODE_LIST.length)] : s.cfg.mode;
  const ids = makeIds(s.players, mode, rand);
  const { set, used } = pickSet(s.usedSets, rand);
  return {
    ...s,
    mode,
    teams: MODES[mode].teams,
    ids,
    seed,
    usedSets: used,
    set,
    phase: 'reveal',
    round: 1,
    endsAt: 0,
    ready: [],
    answers: {},
    shown: [],
    picks: {},
    winners: [],
    gone: [],
    games: s.games + 1,
  };
}

const liveOf = (s: IState) => s.players.filter((p) => !s.gone.includes(p));

function publish(s: IState, now: number): IState {
  const rand = rng(s.seed + s.round * 7919);
  const shown = shuffle(liveOf(s), rand).map((id) => ({ id, text: s.answers[id]?.text ?? '' }));
  return { ...s, phase: 'debate', shown, ready: [], endsAt: now + s.cfg.debateMs };
}
const toPredict = (s: IState, now: number): IState => ({ ...s, phase: 'predict', ready: [], picks: {}, endsAt: now + PREDICT_MS });

function resolve(s: IState): IState {
  const winners = evaluate(s);
  if (winners.length > 0 || s.round >= MAX_ROUNDS) return { ...s, phase: 'end', winners, endsAt: 0 };
  return { ...s, phase: 'result', endsAt: 0 };
}

/** Moves on when everyone who is still here has acted. */
function settle(s: IState, now: number): IState {
  const live = liveOf(s);
  switch (s.phase) {
    case 'reveal':
      return live.every((p) => s.ready.includes(p)) ? { ...s, phase: 'answer', ready: [], endsAt: now + ANSWER_MS } : s;
    case 'answer':
      return live.every((p) => p in s.answers) ? publish(s, now) : s;
    case 'debate':
      return live.every((p) => s.ready.includes(p)) ? toPredict(s, now) : s;
    case 'predict':
      return live.every((p) => p in s.picks) ? resolve(s) : s;
    default:
      return s;
  }
}

export function reduce(s: IState, a: IAction, pid: string): IState {
  if (!s.players.includes(pid)) throw new Error('not a player');
  const here = !s.gone.includes(pid);

  switch (a.type) {
    case 'deal':
      if (s.phase !== 'lobby') throw new Error('already running');
      return deal(s, a.seed);

    case 'ready':
      if (!here || (s.phase !== 'reveal' && s.phase !== 'debate')) throw new Error('cannot ready');
      return settle({ ...s, ready: s.ready.includes(pid) ? s.ready : [...s.ready, pid] }, a.now);

    case 'answer': {
      if (s.phase !== 'answer' || !here) throw new Error('cannot answer');
      if (pid in s.answers) throw new Error('already answered');
      if (!Number.isInteger(a.qi) || a.qi < 0 || a.qi >= s.ids[pid].length) throw new Error('bad question');
      return settle({ ...s, answers: { ...s.answers, [pid]: { text: a.text.trim().slice(0, 100), qi: a.qi } } }, a.now);
    }

    case 'lock': {
      if (s.phase !== 'predict' || !here) throw new Error('cannot lock');
      if (pid in s.picks) throw new Error('already locked');
      const picks = [...new Set(a.picks)].filter((x) => x !== pid && s.players.includes(x));
      return settle({ ...s, picks: { ...s.picks, [pid]: picks } }, a.now);
    }

    case 'timeup': {
      if (a.now < s.endsAt - GRACE_MS) throw new Error('not yet');
      if (s.phase === 'answer') return publish(s, a.now);
      if (s.phase === 'debate') return toPredict(s, a.now);
      if (s.phase === 'predict') return resolve(s);
      throw new Error('nothing to time out');
    }

    case 'next': {
      if (s.phase === 'end') return deal({ ...s, phase: 'lobby' }, a.seed);
      if (s.phase !== 'result') throw new Error('not between rounds');
      const rand = rng(a.seed);
      const { set, used } = pickSet(s.usedSets, rand);
      return { ...s, phase: 'answer', round: s.round + 1, set, usedSets: used, answers: {}, shown: [], picks: {}, ready: [], endsAt: a.now + ANSWER_MS };
    }

    case 'drop': {
      // Any player can report someone who left. The others carry on without them.
      if (s.gone.includes(a.id) || !s.players.includes(a.id) || s.phase === 'end' || s.phase === 'lobby') throw new Error('nothing to drop');
      return settle({ ...s, gone: [...s.gone, a.id], ready: s.ready.filter((x) => x !== a.id) }, a.now);
    }
  }
}
