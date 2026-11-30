export const ROUND_MS = 75_000;
export const ROUNDS = 2; // every player draws this many times
const GRACE_MS = 1500; // tolerance for clock differences between players

export type Phase = 'wait' | 'draw' | 'reveal' | 'end';

export interface FeedItem {
  id: string;
  /** Wrong guesses show their text; correct ones are hidden (empty) so nobody can copy the answer. */
  text: string;
  ok: boolean;
}

export interface DrawState {
  players: string[];
  scores: Record<string, number>;
  round: number;
  /** Index into `players` of the current drawer. */
  drawer: number;
  phase: Phase;
  word: string;
  /** Increases every time a drawing starts; the canvas clears when it changes. */
  turnId: number;
  endsAt: number;
  guessed: string[];
  feed: FeedItem[];
}

// `now` comes from the dispatching client's clock so that `reduce` stays pure.
export type DrawAction =
  | { type: 'begin'; word: string; now: number }
  | { type: 'guess'; text: string; now: number }
  | { type: 'timeup'; now: number }
  | { type: 'next' }
  | { type: 'skip' }
  | { type: 'reset' };

export const init = (players: string[]): DrawState => ({
  players,
  scores: Object.fromEntries(players.map((p) => [p, 0])),
  round: 1,
  drawer: 0,
  phase: 'wait',
  word: '',
  turnId: 0,
  endsAt: 0,
  guessed: [],
  feed: [],
});

/** Lowercase, no accents (including Vietnamese đ), single spaces. "Con mèo" and "con meo" match. */
export const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();

/** "_ _ _  _ _" style hint for guessers. */
export const mask = (word: string) =>
  word
    .split(' ')
    .map((w) => [...w].map(() => '_').join(' '))
    .join('   ');

function advance(s: DrawState): DrawState {
  let drawer = s.drawer + 1;
  let round = s.round;
  if (drawer >= s.players.length) {
    drawer = 0;
    round += 1;
  }
  const base = { ...s, drawer, round, word: '', guessed: [], feed: [] };
  return round > ROUNDS ? { ...base, phase: 'end' } : { ...base, phase: 'wait' };
}

export function reduce(s: DrawState, a: DrawAction, pid: string): DrawState {
  if (a.type === 'reset') return init(s.players);
  if (!s.players.includes(pid)) throw new Error('not a player');
  const drawerId = s.players[s.drawer];

  switch (a.type) {
    case 'begin': {
      if (s.phase !== 'wait' || pid !== drawerId) throw new Error('cannot begin');
      const word = a.word.trim().slice(0, 30);
      if (!word) throw new Error('empty word');
      return { ...s, phase: 'draw', word, turnId: s.turnId + 1, endsAt: a.now + ROUND_MS, guessed: [], feed: [] };
    }
    case 'guess': {
      if (s.phase !== 'draw' || pid === drawerId || s.guessed.includes(pid)) throw new Error('cannot guess');
      if (a.now > s.endsAt + GRACE_MS) throw new Error('too late');
      const text = a.text.trim().slice(0, 40);
      if (!text) throw new Error('empty guess');
      if (normalize(text) !== normalize(s.word)) {
        return { ...s, feed: [...s.feed, { id: pid, text, ok: false }].slice(-12) };
      }
      const remaining = Math.max(0, s.endsAt - a.now);
      const points = 10 + Math.round((90 * remaining) / ROUND_MS);
      const scores = { ...s.scores, [pid]: (s.scores[pid] ?? 0) + points, [drawerId]: (s.scores[drawerId] ?? 0) + 15 };
      const guessed = [...s.guessed, pid];
      const done = guessed.length >= s.players.length - 1;
      return { ...s, scores, guessed, feed: [...s.feed, { id: pid, text: '', ok: true }].slice(-12), phase: done ? 'reveal' : 'draw' };
    }
    case 'timeup':
      if (s.phase !== 'draw' || a.now < s.endsAt - GRACE_MS) throw new Error('not yet');
      return { ...s, phase: 'reveal' };
    case 'next':
      if (s.phase !== 'reveal') throw new Error('not revealing');
      return advance(s);
    case 'skip':
      // Someone left or went away: any other player may skip a drawer who has not started.
      if (s.phase !== 'wait' || pid === drawerId) throw new Error('cannot skip');
      return advance(s);
  }
}
