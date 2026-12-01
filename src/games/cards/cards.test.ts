import { describe, expect, it } from 'vitest';
import { RANK_LABELS, SUIT_LABELS } from './cards';
import { beats, candidatePlays, classify, instantWin, type Variant } from './rules';
import { chopPoints, initState, placePoints, reduceState, suggestPlay, SAM_POINTS, type CState } from './shed';

/** '10♥' -> id */
const c = (s: string) => RANK_LABELS.indexOf(s.slice(0, -1)) * 4 + SUIT_LABELS.indexOf(s.slice(-1));
const cs = (s: string) => s.split(' ').map(c);
const cls = (s: string, v: Variant = 'tienlen') => classify(cs(s), v);
const wins = (prev: string, next: string, v: Variant = 'tienlen') => {
  const p = cls(prev, v);
  const n = cls(next, v);
  return !!p && !!n && beats(p, n, v);
};

describe('classify (Tiến lên)', () => {
  it('recognises the plays', () => {
    expect(cls('5♠')?.kind).toBe('single');
    expect(cls('5♠ 5♣')?.kind).toBe('pair');
    expect(cls('5♦ 5♥')?.kind).toBe('pair');
    expect(cls('5♠ 5♥')).toBeNull(); // a pair is one colour
    expect(cls('5♠ 5♣ 5♦')?.kind).toBe('triple');
    expect(cls('5♠ 5♣ 5♦ 5♥')?.kind).toBe('quad');
    expect(cls('5♠ 6♠ 7♠')).toMatchObject({ kind: 'run', len: 3 });
    expect(cls('5♠ 6♥ 7♠')).toBeNull(); // a run is one suit
    expect(cls('Q♠ K♠ A♠')?.kind).toBe('run');
    expect(cls('K♠ A♠ 2♠')).toBeNull(); // no 2 in a run
    expect(cls('5♠ 5♣ 6♠ 6♣ 7♦ 7♥')).toMatchObject({ kind: 'dpairs', len: 3 });
    expect(cls('5♠ 5♥ 6♠ 6♣ 7♦ 7♥')).toBeNull(); // each pair one colour
    expect(cls('5♠ 5♣ 7♠ 7♣ 8♦ 8♥')).toBeNull(); // not consecutive
    expect(cls('5♠ 5♠')).toBeNull();
  });
  it('Sâm lốc ignores suits', () => {
    expect(cls('5♠ 5♥', 'samloc')?.kind).toBe('pair');
    expect(cls('5♠ 6♥ 7♦', 'samloc')?.kind).toBe('run');
    expect(cls('5♠ 5♥ 6♠ 6♣ 7♦ 7♥', 'samloc')?.kind).toBe('dpairs');
  });
});

describe('beating (Tiến lên)', () => {
  it('a single only beats a higher card of the same suit', () => {
    expect(wins('3♥', '4♥')).toBe(true);
    expect(wins('3♥', '4♠')).toBe(false);
    expect(wins('3♥', '4♦')).toBe(false);
    expect(wins('5♠', '5♥')).toBe(false);
    expect(wins('9♠', '4♠')).toBe(false);
  });
  it('a 2 beats any single; 2s go by suit', () => {
    expect(wins('A♠', '2♠')).toBe(true);
    expect(wins('3♥', '2♠')).toBe(true);
    expect(wins('2♣', '2♦')).toBe(true);
    expect(wins('2♥', '2♠')).toBe(false);
    expect(wins('2♠', 'A♠')).toBe(false);
  });
  it('a pair only beats a higher pair of the same colour; a pair of 2s beats any pair', () => {
    expect(wins('5♠ 5♣', '6♠ 6♣')).toBe(true);
    expect(wins('5♠ 5♣', '6♦ 6♥')).toBe(false);
    expect(wins('K♦ K♥', '2♠ 2♣')).toBe(true);
    expect(wins('2♠ 2♣', '2♦ 2♥')).toBe(true);
    expect(wins('2♦ 2♥', '2♠ 2♣')).toBe(false);
    expect(wins('2♠ 2♣', 'A♦ A♥')).toBe(false);
  });
  it('triples, fours and runs go by rank', () => {
    expect(wins('5♠ 5♣ 5♦', '6♠ 6♣ 6♥')).toBe(true);
    expect(wins('5♠ 5♣ 5♦', '4♠ 4♣ 4♥')).toBe(false);
    expect(wins('5♠ 6♠ 7♠', '6♥ 7♥ 8♥')).toBe(true);
    expect(wins('5♠ 6♠ 7♠', '5♥ 6♥ 7♥ 8♥')).toBe(false); // different length
    expect(wins('5♠ 5♣ 5♦', '6♠ 7♠ 8♠')).toBe(false);
  });
  it('chops', () => {
    expect(wins('2♥', '5♠ 5♣ 6♠ 6♣ 7♦ 7♥')).toBe(true); // three pairs chop a 2
    expect(wins('2♥', '9♠ 9♣ 9♦ 9♥')).toBe(true); // four of a kind chops a 2
    expect(wins('2♠ 2♣', '5♠ 5♣ 6♠ 6♣ 7♦ 7♥ 8♦ 8♥')).toBe(true); // four pairs chop a pair of 2s
    expect(wins('2♠ 2♣', '9♠ 9♣ 9♦ 9♥')).toBe(false); // four of a kind does not
    expect(wins('2♠ 2♣', '5♠ 5♣ 6♠ 6♣ 7♦ 7♥')).toBe(false); // three pairs do not
    expect(wins('5♠ 5♣ 6♠ 6♣ 7♦ 7♥', '9♠ 9♣ 9♦ 9♥')).toBe(true); // four beats three pairs
    expect(wins('9♠ 9♣ 9♦ 9♥', '5♠ 5♣ 6♠ 6♣ 7♦ 7♥ 8♦ 8♥')).toBe(false); // four pairs do not beat a four
    expect(wins('9♠ 9♣ 9♦ 9♥', 'J♠ J♣ J♦ J♥')).toBe(true);
  });
  it('Sâm lốc: rank only, a 2 is one level', () => {
    expect(wins('3♥', '4♠', 'samloc')).toBe(true);
    expect(wins('5♠ 5♣', '6♦ 6♥', 'samloc')).toBe(true);
    expect(wins('2♠', '2♥', 'samloc')).toBe(false);
    expect(wins('A♠', '2♠', 'samloc')).toBe(true);
  });
});

describe('instant wins', () => {
  it('detects four 2s, the dragon and six pairs', () => {
    expect(instantWin(cs('2♠ 2♣ 2♦ 2♥ 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ J♠'))).toBe('fourTwos');
    expect(instantWin(cs('3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 9♠ 10♠ J♠ Q♠ K♠ A♠ 2♠'))).toBe('dragon');
    expect(instantWin(cs('3♠ 3♣ 5♠ 5♣ 7♠ 7♣ 9♠ 9♣ J♠ J♣ K♠ K♣ 2♠'))).toBe('sixPairs');
    expect(instantWin(cs('3♠ 3♣ 5♠ 5♣ 7♠ 7♣ 9♠ 9♣ J♠ J♣ K♠ A♣ 2♠'))).toBeNull();
  });
});

const NOW = 1_000_000;
const act = (s: CState, a: Parameters<typeof reduceState>[1], who: string) => reduceState(s, a, who);
/** A game in progress with hands we choose. */
function table(variant: Variant, hands: Record<string, string>, opts: Partial<CState> = {}, o: Record<string, string | number> = {}): CState {
  const players = Object.keys(hands);
  const s = initState(variant, players, o);
  return {
    ...s,
    phase: 'play',
    games: 1,
    hands: Object.fromEntries(players.map((p) => [p, cs(hands[p]).sort((a, b) => a - b)])),
    turn: players[0],
    turnNo: 1,
    ...opts,
  };
}
const play = (s: CState, who: string, cards: string, now = NOW) => act(s, { type: 'play', cards: cs(cards), now }, who);
const pass = (s: CState, who: string, now = NOW) => act(s, { type: 'pass', now }, who);

describe('dealing', () => {
  it('Tiến lên: 13 cards each, the 3♠ holder leads and must play it', () => {
    let s = initState('tienlen', ['a', 'b', 'c', 'd'], { instant: 'off' });
    for (let seed = 1; ; seed++) {
      const d = act(s, { type: 'deal', seed, now: NOW }, 'a');
      if (d.phase !== 'play') continue; // skip nothing: instant is off so this is always play
      expect(Object.values(d.hands).every((h) => h.length === 13)).toBe(true);
      expect(d.mustInclude).toBe(0);
      expect(d.hands[d.turn]).toContain(0);
      // a play without the 3♠ is refused
      const other = d.hands[d.turn].find((x) => x !== 0)!;
      expect(() => act(d, { type: 'play', cards: [other], now: NOW }, d.turn)).toThrow();
      const ok = act(d, { type: 'play', cards: [0], now: NOW }, d.turn);
      expect(ok.mustInclude).toBeNull();
      break;
    }
  });
  it('with 2-3 players the lowest dealt card leads', () => {
    const d = act(initState('tienlen', ['a', 'b'], { instant: 'off' }), { type: 'deal', seed: 5, now: NOW }, 'a');
    const lowest = Math.min(...Object.values(d.hands).flat());
    expect(d.mustInclude).toBe(lowest);
    expect(d.hands[d.turn]).toContain(lowest);
  });
  it('an instant win ends the game at once', () => {
    let found = false;
    for (let seed = 1; seed < 4000 && !found; seed++) {
      const d = act(initState('tienlen', ['a', 'b', 'c', 'd']), { type: 'deal', seed, now: NOW }, 'a');
      if (d.result?.kind === 'instant') {
        found = true;
        expect(d.result.delta[d.result.winner!]).toBe(3);
        expect(Object.values(d.result.delta).reduce((x, y) => x + y, 0)).toBe(0);
      }
    }
    expect(found).toBe(true);
  });
  it('Sâm lốc: 10 cards each, starts with a declare round', () => {
    const d = act(initState('samloc', ['a', 'b', 'c']), { type: 'deal', seed: 3, now: NOW }, 'a');
    expect(Object.values(d.hands).every((h) => h.length === 10)).toBe(true);
    expect(d.phase).toBe('declare');
  });
});

describe('table flow', () => {
  const base = () => table('tienlen', { a: '3♠ 5♠ 9♦', b: '4♠ 6♠ K♥', c: '7♠ 8♠ A♥', d: '3♦ 10♣ Q♣' });
  it('only the player to move can act; a leader cannot pass', () => {
    const s = base();
    expect(() => play(s, 'b', '4♠')).toThrow();
    expect(() => pass(s, 'a')).toThrow();
  });
  it('plays go round, passing is for the trick, and the holder leads again', () => {
    let s = play(base(), 'a', '3♠');
    expect(s.turn).toBe('b');
    s = play(s, 'b', '4♠');
    s = pass(s, 'c');
    s = pass(s, 'd');
    s = pass(s, 'a'); // everyone else has passed on b's 4♠
    expect(s.trick).toBeNull();
    expect(s.turn).toBe('b'); // b leads
    expect(s.passed).toEqual([]);
  });
  it('someone who passed stays out of the trick', () => {
    let s = play(base(), 'a', '3♠');
    s = pass(s, 'b'); // b passes
    s = play(s, 'c', '7♠'); // 7♠ beats 3♠ (same suit)
    s = pass(s, 'd');
    expect(s.turn).toBe('a'); // b is skipped
    s = pass(s, 'a');
    expect(s.trick).toBeNull();
    expect(s.turn).toBe('c'); // c won the trick
  });
  it('an illegal play is refused', () => {
    const s = play(base(), 'a', '3♠');
    expect(() => play(s, 'b', 'K♥')).toThrow(); // other suit
    expect(() => play(s, 'b', '4♠ 6♠')).toThrow(); // not a combination
    expect(() => play(s, 'b', '9♦')).toThrow(); // not in hand
  });
  it('with strict off anything in your hand can be played', () => {
    const s = table('tienlen', { a: '3♠ 5♠ 9♦', b: '4♠ 6♠ K♥' }, {}, { strict: 'off' });
    const s2 = play(s, 'a', '3♠ 9♦');
    expect(s2.trick?.combo.kind).toBe('free');
    expect(play(s2, 'b', 'K♥').trick?.by).toBe('b');
  });
  it('if the winner of a trick has gone out, the next player still in leads', () => {
    let s = table('tienlen', { a: '3♠', b: '4♠ 6♠', c: '7♠ 8♠', d: '3♦ 10♣' });
    s = play(s, 'a', '3♠'); // a is out
    expect(s.finished).toEqual(['a']);
    expect(s.turn).toBe('b'); // the trick goes on to b
    s = pass(s, 'b');
    s = pass(s, 'c');
    s = pass(s, 'd');
    expect(s.trick).toBeNull();
    expect(s.turn).toBe('b'); // a is out, so b (next after a) leads
  });
  it('the game ends when one player is left and scores by place', () => {
    let s = table('tienlen', { a: '3♠', b: '4♠', c: '5♠', d: '6♦ 7♦' });
    s = play(s, 'a', '3♠'); // a first
    s = play(s, 'b', '4♠'); // b second
    s = play(s, 'c', '5♠'); // c third, d is last
    expect(s.phase).toBe('result');
    expect(s.result?.order).toEqual(['a', 'b', 'c', 'd']);
    expect(s.scores).toEqual({ a: 3, b: 1, c: -1, d: -3 });
    expect(placePoints(0, 2)).toBe(1);
    expect(placePoints(1, 3)).toBe(0);
  });
  it('the match ends after the set number of games', () => {
    let s = table('tienlen', { a: '3♠', b: '4♠' }, { games: 1 } as never);
    s = { ...s, cfg: { ...s.cfg, games: 1 } };
    s = play(s, 'a', '3♠');
    expect(s.phase).toBe('end');
  });
  it('time up passes a follower and plays the lowest card for a leader', () => {
    let s = table('tienlen', { a: '3♠ 5♠', b: '4♠ 6♠' }, { endsAt: NOW + 10_000 }, { timer: 20000 });
    const late = NOW + 10_000;
    expect(() => act(s, { type: 'timeout', turnNo: s.turnNo, now: NOW }, 'b')).toThrow();
    expect(() => act(s, { type: 'timeout', turnNo: 99, now: late }, 'b')).toThrow();
    s = act(s, { type: 'timeout', turnNo: s.turnNo, now: late }, 'b'); // a leads: lowest card
    expect(s.trick?.cards).toEqual(cs('3♠'));
    expect(s.turn).toBe('b');
    s = act(s, { type: 'timeout', turnNo: s.turnNo, now: s.endsAt }, 'a'); // b passes by timeout
    expect(s.trick).toBeNull();
    expect(s.turn).toBe('a');
  });
});

describe('hints', () => {
  it('are limited per player and suggest a legal play', () => {
    let s = table('tienlen', { a: '3♠ 5♠ 9♦', b: '4♠ 6♠ K♥' }, {}, { hints: 3 });
    s = play(s, 'a', '3♠');
    const sug = suggestPlay(s, 'b')!;
    expect(sug).toEqual(cs('4♠'));
    for (let i = 0; i < 3; i++) s = act(s, { type: 'hint' }, 'b');
    expect(() => act(s, { type: 'hint' }, 'b')).toThrow();
    expect(suggestPlay(table('tienlen', { a: '3♠', b: '4♥' }, { trick: { by: 'a', cards: cs('3♠'), combo: cls('3♠')! } }), 'b')).toBeNull();
  });
  it('the leader is steered to the required card', () => {
    const s = table('tienlen', { a: '3♠ 5♠ 9♦', b: '4♠' }, { mustInclude: c('3♠') });
    expect(suggestPlay(s, 'a')).toEqual(cs('3♠'));
    expect(candidatePlays(cs('3♠ 3♣ 3♦'), 'tienlen').some((p) => p.length === 3)).toBe(true);
  });
});

describe('Sâm lốc', () => {
  const sam = (declarer: string | null = null) =>
    table('samloc', { a: '3♠ 5♠ 9♦', b: '4♠ 6♠ K♥', c: '7♠ 8♠ A♥' }, { declarer });
  it('the declare round: anyone can call, or everyone declines', () => {
    let s = act(initState('samloc', ['a', 'b', 'c']), { type: 'deal', seed: 3, now: NOW }, 'a');
    const leader = s.firstLeader;
    s = act(s, { type: 'declare', sam: false, now: NOW }, 'a');
    s = act(s, { type: 'declare', sam: false, now: NOW }, 'b');
    expect(s.phase).toBe('declare');
    s = act(s, { type: 'declare', sam: false, now: NOW }, 'c');
    expect(s.phase).toBe('play');
    expect(s.turn).toBe(leader);
    let t = act(initState('samloc', ['a', 'b', 'c']), { type: 'deal', seed: 3, now: NOW }, 'a');
    t = act(t, { type: 'declare', sam: true, now: NOW }, 'c');
    expect(t.declarer).toBe('c');
    expect(t.turn).toBe('c'); // the caller leads
  });
  it('báo sâm succeeds: +10 from each other player', () => {
    let s = table('samloc', { a: '3♠ 5♠', b: '4♠ 6♠', c: '7♠ 8♠' }, { declarer: 'a' });
    s = play(s, 'a', '3♠');
    s = pass(s, 'b');
    s = pass(s, 'c');
    s = play(s, 'a', '5♠');
    expect(s.result?.kind).toBe('samOk');
    expect(s.scores).toEqual({ a: 2 * SAM_POINTS, b: -SAM_POINTS, c: -SAM_POINTS });
  });
  it('báo sâm fails when anyone beats a play: caller -10, that player +10, others 0', () => {
    let s = table('samloc', { a: '3♠ 5♠', b: '4♠ 6♠', c: '7♠ 8♠' }, { declarer: 'a' });
    s = play(s, 'a', '3♠');
    s = play(s, 'b', '4♠');
    expect(s.result?.kind).toBe('samFail');
    expect(s.scores).toEqual({ a: -SAM_POINTS, b: SAM_POINTS, c: 0 });
    expect(s.phase).toBe('result');
  });
  it('chopping a 2 ends the game: the chopped player loses 10 per player, the chopper wins it', () => {
    let s = table('samloc', { a: '2♠ 5♠', b: '4♠ 6♠ 7♠ 8♠ 9♠ 10♠', c: '9♠ 9♣ 9♦ 9♥ J♠' });
    s = play(s, 'a', '2♠');
    s = pass(s, 'b');
    s = play(s, 'c', '9♠ 9♣ 9♦ 9♥');
    expect(s.result?.kind).toBe('chop');
    expect(s.scores).toEqual({ a: -chopPoints(3), b: 0, c: chopPoints(3) });
    expect(chopPoints(4)).toBe(40);
  });
  it('without a call the game ends at the first empty hand: others pay one point per card left', () => {
    let s = table('samloc', { a: '3♠', b: '4♠ 6♠ 7♠', c: '5♠ 6♣' });
    s = play(s, 'a', '3♠');
    expect(s.result?.kind).toBe('normal');
    expect(s.phase).toBe('result');
    expect(s.scores).toEqual({ a: 5, b: -3, c: -2 });
    const next = act(s, { type: 'deal', seed: 9, now: NOW }, 'a');
    expect(next.firstLeader).toBe('a'); // the winner leads next
    expect(next.games).toBe(2);
  });
  it('a win with two players matches the card count', () => {
    const s = play(table('samloc', { a: '3♠', b: '4♠' }), 'a', '3♠');
    expect(s.scores).toEqual({ a: 1, b: -1 });
  });
});
