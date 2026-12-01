import { describe, expect, it } from 'vitest';
import { init as rawInit, MAX_PLAYERS, reduce, roleCounts, VOTE_MS, type UAction, type UState } from './logic';
import { PAIRS } from './words';

const init = (players: string[], o: Record<string, string | number> = {}) => rawInit(players, { prejoin: 1, ...o });
const P = ['a', 'b', 'c', 'd', 'e', 'f'];
const T0 = 1_000_000;
const act = (s: UState, a: UAction, who: string) => reduce(s, a, who);

/** Deal, everyone ready, ready to describe. */
function started(players = P, opts = {}, seed = 7): UState {
  let s = act(init(players, opts), { type: 'deal', seed }, players[0]);
  for (const p of players) s = act(s, { type: 'ready', now: T0 }, p);
  return s;
}
const speakAll = (s: UState, now = T0) => {
  while (s.phase === 'describe') s = act(s, { type: 'hint', text: 'hi', turn: s.turn, now }, s.order[s.turn]);
  return s;
};
const toVote = (s: UState, now = T0) => {
  s = speakAll(s, now);
  for (const p of s.alive) s = act(s, { type: 'ready', now }, p);
  return s;
};
const voteAll = (s: UState, target: string, now = T0) => {
  for (const p of s.alive) if (p !== target) s = act(s, { type: 'vote', target, now }, p);
  // the target votes for someone else
  const other = s.alive.find((x) => x !== target)!;
  return act(s, { type: 'vote', target: other, now }, target);
};
const byRole = (s: UState, r: string) => s.players.filter((p) => s.roles[p] === r);

describe('words', () => {
  it('has 40 distinct pairs per language', () => {
    for (const l of ['vi', 'en'] as const) {
      expect(PAIRS[l].length).toBeGreaterThanOrEqual(40);
      for (const [a, b] of PAIRS[l]) expect(a).not.toBe(b);
    }
  });
});

describe('roles', () => {
  it('civilians always outnumber the others', () => {
    for (let n = 4; n <= 10; n++) for (const white of [false, true]) {
      const { und, white: w } = roleCounts(n, { und: 2, white, hintMs: 1, discussMs: 1, lang: 'en' });
      expect(n - und - (w ? 1 : 0)).toBeGreaterThan(und + (w ? 1 : 0));
      expect(und).toBeGreaterThanOrEqual(1);
    }
  });
  it('deals one different word to the undercover and none to Mr. White', () => {
    const s = started(P, { white: 'on' });
    expect(byRole(s, 'und')).toHaveLength(1);
    expect(byRole(s, 'white')).toHaveLength(1);
    const u = byRole(s, 'und')[0];
    expect(s.words[u]).toBe(s.undWord);
    expect(s.undWord).not.toBe(s.civWord);
    expect(s.words[byRole(s, 'white')[0]]).toBe('');
    expect(byRole(s, 'civ').every((p) => s.words[p] === s.civWord)).toBe(true);
  });
  it('is deterministic for a seed and needs 4 players', () => {
    expect(act(init(P), { type: 'deal', seed: 3 }, 'a')).toEqual(act(init(P), { type: 'deal', seed: 3 }, 'a'));
    expect(() => act(init(['a', 'b', 'c']), { type: 'deal', seed: 1 }, 'a')).toThrow();
  });
  it('does not repeat a pair in a session', () => {
    let s = init(P);
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      s = { ...act(s, { type: 'deal', seed: i * 31 + 5 }, 'a'), phase: 'lobby' };
      seen.add(s.civWord + '|' + s.undWord);
    }
    expect(seen.size).toBe(40);
  });
});

describe('describe phase', () => {
  it('starts after everyone is ready and goes in order', () => {
    const s = started();
    expect(s.phase).toBe('describe');
    expect(s.endsAt).toBe(T0 + s.cfg.hintMs);
    expect(() => act(s, { type: 'hint', text: 'x', turn: 0, now: T0 }, s.order[1])).toThrow();
    const s2 = act(s, { type: 'hint', text: ' sweet ', turn: 0, now: T0 + 5000 }, s.order[0]);
    expect(s2.hints[0]).toEqual({ id: s.order[0], text: 'sweet', round: 1 });
    expect(s2.turn).toBe(1);
    expect(s2.endsAt).toBe(T0 + 5000 + s.cfg.hintMs);
  });
  it('time up skips the speaker once (stale reports are ignored)', () => {
    const s = started();
    expect(() => act(s, { type: 'timeup', turn: 0, now: T0 + 1000 }, 'a')).toThrow();
    const s2 = act(s, { type: 'timeup', turn: 0, now: T0 + s.cfg.hintMs }, 'c');
    expect(s2.hints[0].text).toBe('');
    expect(() => act(s2, { type: 'timeup', turn: 0, now: T0 + s.cfg.hintMs }, 'b')).toThrow();
  });
  it('moves to discussion after the last speaker', () => {
    const s = speakAll(started());
    expect(s.phase).toBe('discuss');
    expect(s.hints).toHaveLength(6);
  });
});

describe('discussion and voting', () => {
  it('goes to voting when all are ready, or on time up', () => {
    const s = toVote(started());
    expect(s.phase).toBe('vote');
    const d = speakAll(started());
    expect(act(d, { type: 'timeup', turn: 0, now: d.endsAt }, 'a').phase).toBe('vote');
  });
  it('eliminates the most voted player', () => {
    const s = toVote(started());
    const target = byRole(s, 'civ')[0];
    const r = voteAll(s, target);
    expect(r.out).toEqual({ id: target, role: 'civ' });
    expect(r.alive).not.toContain(target);
    expect(r.phase).toBe('result');
  });
  it('cannot vote for yourself or a dead player', () => {
    const s = toVote(started());
    expect(() => act(s, { type: 'vote', target: 'a', now: T0 }, 'a')).toThrow();
  });
  it('a tie repeats the vote between the tied, a second tie eliminates nobody', () => {
    let s = toVote(started());
    // a,b,c vote for d; d,e,f vote for a... make a 3-3 tie between d and a
    for (const v of ['a', 'b', 'c']) s = act(s, { type: 'vote', target: v === 'a' ? 'b' : 'd', now: T0 }, v);
    for (const v of ['d', 'e', 'f']) s = act(s, { type: 'vote', target: v === 'f' ? 'b' : 'a', now: T0 }, v);
    // b has 2 (a and f), d has 2 (b,c), a has 2 (d,e): three-way tie
    expect(s.revote).not.toBeNull();
    expect(s.phase).toBe('vote');
    const cands = s.revote!;
    expect(() => act(s, { type: 'vote', target: P.find((p) => !cands.includes(p))!, now: T0 }, cands[0] === 'a' ? 'b' : 'a')).toThrow();
    // everybody votes again, in a way that ties again
    const [x, y] = cands;
    for (const v of s.alive) {
      const t = v === x ? y : v === y ? x : v < 'd' ? x : y;
      s = act(s, { type: 'vote', target: t, now: T0 }, v);
      if (s.phase !== 'vote') break;
    }
    expect(s.phase === 'result' || s.phase === 'end').toBe(true);
  });
  it('time up with some missing votes counts what is there', () => {
    let s = toVote(started());
    s = act(s, { type: 'vote', target: 'c', now: T0 }, 'a');
    s = act(s, { type: 'vote', target: 'c', now: T0 }, 'b');
    const r = act(s, { type: 'timeup', turn: 0, now: T0 + VOTE_MS }, 'd');
    expect(r.out?.id).toBe('c');
  });
  it('time up with no votes eliminates nobody and the game goes on', () => {
    const s = toVote(started());
    const r = act(s, { type: 'timeup', turn: 0, now: T0 + VOTE_MS }, 'a');
    expect(r.out).toBeNull();
    expect(r.phase).toBe('result');
    expect(r.alive).toHaveLength(6);
  });
});

describe('winning', () => {
  it('civilians win by voting out the undercover; scoring', () => {
    const s = toVote(started());
    const u = byRole(s, 'und')[0];
    const r = voteAll(s, u);
    expect(r.phase).toBe('end');
    expect(r.winner).toBe('civ');
    for (const p of byRole(r, 'civ')) expect(r.scores[p]).toBe(2);
    expect(r.scores[u]).toBe(0);
  });
  it('undercover wins when two players are left', () => {
    let s = started(['a', 'b', 'c', 'd']);
    const u = byRole(s, 'und')[0];
    s = toVote(s);
    s = voteAll(s, byRole(s, 'civ')[0]); // 3 left
    expect(s.phase).toBe('result');
    s = act(s, { type: 'next', seed: 9, now: T0 }, 'a');
    expect(s.round).toBe(2);
    expect(s.order).toHaveLength(3);
    s = toVote(s);
    s = voteAll(s, byRole(s, 'civ').find((c) => s.alive.includes(c))!);
    expect(s.phase).toBe('end');
    expect(s.winner).toBe('und');
    expect(s.scores[u]).toBe(4);
  });
  it('Mr. White gets a guess when voted out', () => {
    let s = toVote(started(P, { white: 'on' }, 11));
    const w = byRole(s, 'white')[0];
    s = voteAll(s, w);
    expect(s.phase).toBe('guess');
    expect(() => act(s, { type: 'guess', text: s.civWord }, 'a' === w ? 'b' : 'a')).toThrow();
    const right = act(s, { type: 'guess', text: s.civWord.toUpperCase() }, w);
    expect(right.winner).toBe('white');
    expect(right.scores[w]).toBe(4);
    const wrong = act(s, { type: 'guess', text: 'nope' }, w);
    expect(wrong.phase).toBe('result');
    expect(wrong.alive).not.toContain(w);
  });
  it('play again deals a new game and keeps the scores', () => {
    let s = toVote(started());
    s = voteAll(s, byRole(s, 'und')[0]);
    const scores = s.scores;
    const again = act(s, { type: 'next', seed: 99, now: T0 }, 'a');
    expect(again.phase).toBe('reveal');
    expect(again.scores).toEqual(scores);
    expect(again.games).toBe(2);
    expect(again.alive).toHaveLength(6);
  });
});

describe('leaving players', () => {
  it('a speaker who left is skipped', () => {
    const s = started();
    const gone = s.order[0];
    const r = act(s, { type: 'drop', id: gone, now: T0 + 10 }, s.order[1]);
    expect(r.alive).not.toContain(gone);
    expect(r.turn).toBe(1);
    expect(r.endsAt).toBe(T0 + 10 + s.cfg.hintMs);
  });
  it('a missing voter does not block the vote', () => {
    let s = toVote(started());
    for (const p of ['a', 'b', 'c', 'd', 'e']) s = act(s, { type: 'vote', target: p === 'a' ? 'b' : 'a', now: T0 }, p);
    expect(s.phase).toBe('vote');
    const r = act(s, { type: 'drop', id: 'f', now: T0 }, 'a');
    expect(r.phase === 'result' || r.phase === 'end' || r.revote !== null).toBe(true);
  });
  it('the game ends if the impostors are all gone', () => {
    const s = started();
    const u = byRole(s, 'und')[0];
    const r = act(s, { type: 'drop', id: u, now: T0 }, s.players.find((p) => p !== u)!);
    expect(r.winner).toBe('civ');
  });
});

describe('settings', () => {
  it('reads and validates settings', () => {
    const s = init(P, { und: 2, white: 'on', hint: 45000, discuss: 60000, lang: 'en' });
    expect(s.cfg).toEqual({ und: 2, white: true, hintMs: 45000, discussMs: 60000, lang: 'en' });
    expect(init(P, { und: 9, hint: 5, lang: 'xx' }).cfg).toEqual({ und: 'auto', white: false, hintMs: 30000, discussMs: 120000, lang: 'vi' });
  });
});

describe('joining', () => {
  it('starts empty; players join, can leave, and need 4 to deal', () => {
    let s = rawInit(['x', 'y']);
    expect(s.players).toEqual([]);
    for (const p of ['a', 'b', 'c']) s = act(s, { type: 'join' }, p);
    expect(s.players).toEqual(['a', 'b', 'c']);
    expect(act(s, { type: 'join' }, 'a')).toEqual(s); // joining twice changes nothing
    expect(() => act(s, { type: 'deal', seed: 1 }, 'a')).toThrow();
    expect(() => act(s, { type: 'deal', seed: 1 }, 'z')).toThrow(); // not joined
    s = act(s, { type: 'leave' }, 'c');
    expect(s.players).toEqual(['a', 'b']);
    for (const p of ['c', 'd']) s = act(s, { type: 'join' }, p);
    s = act(s, { type: 'deal', seed: 1 }, 'a');
    expect(s.phase).toBe('reveal');
    expect(s.players).toEqual(['a', 'b', 'c', 'd']);
    expect(s.alive).toEqual(s.players);
  });
  it('is capped, and closed while a game runs', () => {
    let s = rawInit([]);
    for (let i = 0; i < MAX_PLAYERS; i++) s = act(s, { type: 'join' }, `p${i}`);
    expect(() => act(s, { type: 'join' }, 'late')).toThrow();
    s = act(s, { type: 'deal', seed: 1 }, 'p0');
    expect(() => act(s, { type: 'join' }, 'late')).toThrow();
    expect(() => act(s, { type: 'leave' }, 'p0')).toThrow();
  });
  it('lets someone join before the next game and be dealt in', () => {
    let s = toVote(started());
    s = voteAll(s, byRole(s, 'und')[0]);
    expect(s.phase).toBe('end');
    s = act(s, { type: 'join' }, 'g');
    expect(s.scores.g).toBe(0);
    s = act(s, { type: 'next', seed: 5, now: T0 }, 'a');
    expect(s.players).toContain('g');
    expect(s.alive).toHaveLength(7);
  });
});

describe('lobby and leaving the room', () => {
  it('a joined player who left the room is removed from the lobby', () => {
    let s = rawInit([]);
    for (const p of ['a', 'b', 'c']) s = act(s, { type: 'join' }, p);
    s = act(s, { type: 'drop', id: 'c', now: T0 }, 'a');
    expect(s.players).toEqual(['a', 'b']);
  });
});
