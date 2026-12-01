import { PAIRS, type WordLang } from './words';

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 10;
export const VOTE_MS = 60_000;
const GRACE_MS = 1500; // tolerance for clock differences between players

export type Role = 'civ' | 'und' | 'white';
export type Phase = 'lobby' | 'reveal' | 'describe' | 'discuss' | 'vote' | 'guess' | 'result' | 'end';
export type Winner = 'civ' | 'und' | 'white';

export interface Hint {
  id: string;
  /** What the speaker said (from speech or typed). Empty = skipped. */
  text: string;
  round: number;
}

export interface Settings {
  und: number | 'auto';
  white: boolean;
  hintMs: number;
  discussMs: number;
  lang: WordLang;
}

export interface UState {
  players: string[];
  alive: string[];
  roles: Record<string, Role>;
  words: Record<string, string>;
  civWord: string;
  undWord: string;
  usedPairs: number[];
  phase: Phase;
  round: number;
  /** Speaking order of this round. */
  order: string[];
  turn: number;
  endsAt: number;
  ready: string[];
  hints: Hint[];
  votes: Record<string, string>;
  /** Set while a tied vote is being repeated between these players. */
  revote: string[] | null;
  lastVotes: Record<string, string>;
  out: { id: string; role: Role } | null;
  /** Mr. White, eliminated and about to guess the civilians' word. */
  pending: string | null;
  winner: Winner | null;
  scores: Record<string, number>;
  games: number;
  cfg: Settings;
}

// `now` and `seed` come from the dispatching client so that `reduce` stays pure.
export type UAction =
  | { type: 'join' }
  | { type: 'leave' }
  | { type: 'deal'; seed: number }
  | { type: 'ready'; now: number }
  | { type: 'hint'; text: string; turn: number; now: number }
  | { type: 'timeup'; turn: number; now: number }
  | { type: 'vote'; target: string; now: number }
  | { type: 'guess'; text: string }
  | { type: 'next'; seed: number; now: number }
  | { type: 'drop'; id: string; now: number };

const oneOf = <T,>(v: unknown, allowed: T[], d: T): T => (allowed.includes(v as T) ? (v as T) : d);

/** Players join inside the game's lobby. `prejoin` seats everyone at once (used by the /demo hot-seat preview and tests). */
export const init = (seats: string[], o: Record<string, string | number> = {}): UState => {
  const players = o.prejoin ? seats : [];
  return {
  players,
  alive: players,
  roles: {},
  words: {},
  civWord: '',
  undWord: '',
  usedPairs: [],
  phase: 'lobby',
  round: 0,
  order: [],
  turn: 0,
  endsAt: 0,
  ready: [],
  hints: [],
  votes: {},
  revote: null,
  lastVotes: {},
  out: null,
  pending: null,
  winner: null,
  scores: Object.fromEntries(players.map((p) => [p, 0])),
  games: 0,
  cfg: {
    und: oneOf<number | 'auto'>(o.und === 'auto' ? 'auto' : Number(o.und), ['auto', 1, 2], 'auto'),
    white: o.white === 'on',
    hintMs: oneOf(Number(o.hint), [20_000, 30_000, 45_000], 30_000),
    discussMs: oneOf(Number(o.discuss), [60_000, 120_000, 180_000], 120_000),
    lang: oneOf<WordLang>(o.lang as WordLang, ['vi', 'en'], 'vi'),
  },
  };
};

/** Lowercase, no accents (including Vietnamese đ), single spaces. */
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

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

/** How many undercovers and whether Mr. White plays, so that civilians always outnumber the others. */
export function roleCounts(n: number, cfg: Settings): { und: number; white: boolean } {
  const maxImpostors = Math.floor((n - 1) / 2);
  const white = cfg.white && maxImpostors >= 2;
  const wanted = cfg.und === 'auto' ? (n >= 8 ? 2 : 1) : cfg.und;
  const und = Math.max(1, Math.min(wanted, maxImpostors - (white ? 1 : 0)));
  return { und, white };
}

function deal(s: UState, seed: number): UState {
  const n = s.players.length;
  if (n < MIN_PLAYERS) throw new Error('need more players');
  const rand = rng(seed);
  const pairs = PAIRS[s.cfg.lang];
  let used = s.usedPairs.length >= pairs.length ? [] : s.usedPairs;
  const free = pairs.map((_, i) => i).filter((i) => !used.includes(i));
  const idx = free[Math.floor(rand() * free.length)];
  used = [...used, idx];
  const [a, b] = pairs[idx];
  const [civWord, undWord] = rand() < 0.5 ? [a, b] : [b, a];
  const { und, white } = roleCounts(n, s.cfg);
  const mixed = shuffle(s.players, rand);
  const roles: Record<string, Role> = {};
  const words: Record<string, string> = {};
  mixed.forEach((id, i) => {
    const role: Role = i < und ? 'und' : white && i === und ? 'white' : 'civ';
    roles[id] = role;
    words[id] = role === 'civ' ? civWord : role === 'und' ? undWord : '';
  });
  return {
    ...s,
    alive: s.players,
    roles,
    words,
    civWord,
    undWord,
    usedPairs: used,
    phase: 'reveal',
    round: 1,
    order: shuffle(s.players, rand),
    turn: 0,
    endsAt: 0,
    ready: [],
    hints: [],
    votes: {},
    revote: null,
    lastVotes: {},
    out: null,
    pending: null,
    winner: null,
    games: s.games + 1,
  };
}

function finish(s: UState, winner: Winner): UState {
  const scores = { ...s.scores };
  for (const id of s.players) {
    const r = s.roles[id];
    const gain = winner === 'civ' ? (r === 'civ' ? 2 : 0) : winner === 'und' ? (r !== 'civ' ? 4 : 0) : r === 'white' ? 4 : 0;
    scores[id] = (scores[id] ?? 0) + gain;
  }
  return { ...s, phase: 'end', winner, scores, pending: null };
}

/** The finished game if someone has won, otherwise null. */
function winCheck(s: UState): UState | null {
  const impostors = s.alive.filter((id) => s.roles[id] !== 'civ');
  if (impostors.length === 0) return finish(s, 'civ');
  if (s.alive.length <= 2) return finish(s, impostors.some((id) => s.roles[id] === 'und') ? 'und' : 'white');
  return null;
}

const checkWin = (s: UState): UState => winCheck(s) ?? { ...s, phase: 'result', pending: null };

function eliminate(s: UState, id: string): UState {
  const next = { ...s, alive: s.alive.filter((x) => x !== id), out: { id, role: s.roles[id] }, pending: null };
  return s.roles[id] === 'white' ? { ...next, phase: 'guess', pending: id } : checkWin(next);
}

function tally(s: UState, now: number): UState {
  const count: Record<string, number> = {};
  for (const [voter, target] of Object.entries(s.votes)) {
    if (s.alive.includes(voter) && s.alive.includes(target)) count[target] = (count[target] ?? 0) + 1;
  }
  const max = Math.max(0, ...Object.values(count));
  const tied = Object.keys(count).filter((id) => count[id] === max);
  const done = { ...s, lastVotes: s.votes, votes: {}, revote: null };
  if (max === 0) return { ...done, phase: 'result', out: null };
  if (tied.length > 1) {
    if (s.revote === null) return { ...s, lastVotes: s.votes, votes: {}, revote: tied, endsAt: now + VOTE_MS };
    return { ...done, phase: 'result', out: null };
  }
  return eliminate(done, tied[0]);
}

/** Moves on when everyone who still has to act has acted. */
function settle(s: UState, now: number): UState {
  switch (s.phase) {
    case 'reveal':
      return s.alive.every((id) => s.ready.includes(id))
        ? { ...s, phase: 'describe', turn: 0, endsAt: now + s.cfg.hintMs, ready: [] }
        : s;
    case 'describe': {
      let turn = s.turn;
      while (turn < s.order.length && !s.alive.includes(s.order[turn])) turn++;
      if (turn >= s.order.length) return { ...s, turn, phase: 'discuss', endsAt: now + s.cfg.discussMs, ready: [] };
      return turn === s.turn ? s : { ...s, turn, endsAt: now + s.cfg.hintMs };
    }
    case 'discuss':
      return s.alive.every((id) => s.ready.includes(id))
        ? { ...s, phase: 'vote', endsAt: now + VOTE_MS, votes: {}, revote: null, ready: [] }
        : s;
    case 'vote':
      return s.alive.every((id) => id in s.votes) ? tally(s, now) : s;
    default:
      return s;
  }
}

export function reduce(s: UState, a: UAction, pid: string): UState {
  // Joining is open to anyone in the room, before a game starts or between games.
  if (a.type === 'join') {
    if (s.phase !== 'lobby' && s.phase !== 'end') throw new Error('game running');
    if (s.players.includes(pid)) return s;
    if (s.players.length >= MAX_PLAYERS) throw new Error('full');
    const players = [...s.players, pid];
    return { ...s, players, alive: s.phase === 'lobby' ? players : s.alive, scores: { ...s.scores, [pid]: s.scores[pid] ?? 0 } };
  }
  if (!s.players.includes(pid)) throw new Error('not a player');
  const alive = s.alive.includes(pid);

  switch (a.type) {
    case 'leave': {
      if (s.phase !== 'lobby') throw new Error('game running');
      const players = s.players.filter((x) => x !== pid);
      return { ...s, players, alive: players };
    }

    case 'deal':
      if (s.phase !== 'lobby' && s.phase !== 'end') throw new Error('already running');
      return deal(s, a.seed);

    case 'ready':
      if (!alive || (s.phase !== 'reveal' && s.phase !== 'discuss')) throw new Error('cannot ready');
      return settle({ ...s, ready: s.ready.includes(pid) ? s.ready : [...s.ready, pid] }, a.now);

    case 'hint': {
      if (s.phase !== 'describe' || a.turn !== s.turn || s.order[s.turn] !== pid) throw new Error('not your turn');
      const hints = [...s.hints, { id: pid, text: a.text.trim().slice(0, 120), round: s.round }];
      return settle({ ...s, hints, turn: s.turn + 1, endsAt: a.now + s.cfg.hintMs }, a.now);
    }

    case 'timeup': {
      if (a.now < s.endsAt - GRACE_MS) throw new Error('not yet');
      if (s.phase === 'describe') {
        if (a.turn !== s.turn) throw new Error('stale');
        const hints = [...s.hints, { id: s.order[s.turn], text: '', round: s.round }];
        return settle({ ...s, hints, turn: s.turn + 1, endsAt: a.now + s.cfg.hintMs }, a.now);
      }
      if (s.phase === 'discuss') return { ...s, phase: 'vote', endsAt: a.now + VOTE_MS, votes: {}, revote: null, ready: [] };
      if (s.phase === 'vote') return tally(s, a.now);
      throw new Error('nothing to time out');
    }

    case 'vote': {
      if (s.phase !== 'vote' || !alive) throw new Error('cannot vote');
      if (a.target === pid || !s.alive.includes(a.target)) throw new Error('bad target');
      if (s.revote && !s.revote.includes(a.target)) throw new Error('not a candidate');
      return settle({ ...s, votes: { ...s.votes, [pid]: a.target } }, a.now);
    }

    case 'guess': {
      if (s.phase !== 'guess' || s.pending !== pid) throw new Error('not guessing');
      return normalize(a.text) !== '' && normalize(a.text) === normalize(s.civWord) ? finish(s, 'white') : checkWin({ ...s, pending: null });
    }

    case 'next': {
      if (s.phase === 'end') return deal(s, a.seed);
      if (s.phase !== 'result') throw new Error('not between rounds');
      const rand = rng(a.seed);
      return {
        ...s,
        phase: 'describe',
        round: s.round + 1,
        order: shuffle(s.alive, rand),
        turn: 0,
        endsAt: a.now + s.cfg.hintMs,
        votes: {},
        revote: null,
        out: null,
        ready: [],
      };
    }

    case 'drop': {
      // Any player can report someone who left. They are out of the game and the others carry on.
      if (!s.alive.includes(a.id) || s.phase === 'end') throw new Error('nothing to drop');
      if (s.phase === 'lobby') {
        const players = s.players.filter((x) => x !== a.id);
        return { ...s, players, alive: players };
      }
      const n: UState = {
        ...s,
        alive: s.alive.filter((x) => x !== a.id),
        ready: s.ready.filter((x) => x !== a.id),
        votes: Object.fromEntries(Object.entries(s.votes).filter(([v]) => v !== a.id)),
        pending: s.pending === a.id ? null : s.pending,
      };
      if (s.phase === 'guess' && s.pending === a.id) return checkWin(n);
      return winCheck(n) ?? settle(n, a.now);
    }
  }
}
