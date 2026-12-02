import { describe, expect, it } from 'vitest';
import { RANK_LABELS, SUIT_LABELS } from '../cards/cards';
import { evaluate, initState, isLast, reduce, betRange, BET_MS, REVEAL_MS, phaseKey, type BState } from './logic';

const c = (s: string) => RANK_LABELS.indexOf(s.slice(0, -1)) * 4 + SUIT_LABELS.indexOf(s.slice(-1));
const h = (s: string) => evaluate(s.split(' ').map(c));
const P = ['a', 'b', 'c'];

describe('hands', () => {
  it('scores mod 10 with A=1 and tens/faces = 0', () => {
    expect(h('A♠ 2♠ 3♠').score).toBe(6);
    expect(h('9♠ 5♦ 5♣').score).toBe(9);
    expect(h('10♠ J♠ 5♥').score).toBe(5);
    expect(h('10♠ 10♣ 10♦').score).toBe(0);
    expect(h('9♠ 9♣ 9♦').score).toBe(7);
  });
  it('ba tây = three J/Q/K and beats a 9', () => {
    expect(h('J♠ Q♣ K♦').baTay).toBe(true);
    expect(h('10♠ Q♣ K♦').baTay).toBe(false);
    expect(h('J♠ J♣ J♦').key).toBeGreaterThan(h('9♠ 10♦ J♦').key);
  });
  it('higher score wins, then highest card, then suit', () => {
    expect(h('9♠ 10♣ J♦').key).toBeGreaterThan(h('8♠ 10♣ J♦').key);
    // both nút 9: K♠ 4 5 vs Q♠ 4 5 -> K wins
    expect(h('K♠ 4♣ 5♦').key).toBeGreaterThan(h('Q♠ 4♣ 5♦').key);
    // same top rank: suit decides (♥ > ♠)
    expect(h('K♥ 4♣ 5♦').key).toBeGreaterThan(h('K♠ 4♣ 5♦').key);
  });
});

function round(hands: Record<string, string>, bets: Record<string, number>, chips?: Record<string, number>): BState {
  let s = initState(P, { rounds: 5, chips: 1000, minBet: 10, maxBet: 100 });
  s = { ...s, endsAt: 1, phase: 'reveal', bets, revealed: [], hands: Object.fromEntries(Object.entries(hands).map(([k, v]) => [k, v.split(' ').map(c)])) };
  if (chips) s = { ...s, chips };
  for (const id of P) s = reduce(s, { type: 'reveal', now: 5 }, id);
  return s;
}

describe('flow', () => {
  it('deals after every bet is in', () => {
    let s = initState(P, {});
    s = reduce(s, { type: 'arm', now: 1000 }, 'a');
    expect(s.endsAt).toBe(1000 + BET_MS);
    s = reduce(s, { type: 'bet', amount: 50, seed: 7, now: 2000 }, 'a');
    s = reduce(s, { type: 'bet', amount: 10, seed: 8, now: 2100 }, 'b');
    expect(s.phase).toBe('bet');
    s = reduce(s, { type: 'bet', amount: 100, seed: 9, now: 2200 }, 'c');
    expect(s.phase).toBe('reveal');
    expect(P.every((p) => s.hands[p].length === 3)).toBe(true);
    expect(new Set(P.flatMap((p) => s.hands[p])).size).toBe(9);
    expect(s.endsAt).toBe(2200 + REVEAL_MS);
  });
  it('rejects bad bets', () => {
    const s = initState(P, {});
    expect(() => reduce(s, { type: 'bet', amount: 5, seed: 1, now: 1 }, 'a')).toThrow();
    expect(() => reduce(s, { type: 'bet', amount: 101, seed: 1, now: 1 }, 'a')).toThrow();
    expect(() => reduce(s, { type: 'bet', amount: 50, seed: 1, now: 1 }, 'zzz')).toThrow();
  });
  it('winner takes each loser\'s bet', () => {
    const s = round({ a: '9♠ 10♣ J♦', b: '5♠ 10♣ J♦', c: '4♠ 10♣ J♦' }, { a: 10, b: 50, c: 100 });
    expect(s.phase).toBe('result');
    expect(s.result?.winner).toBe('a');
    expect(s.chips).toEqual({ a: 1150, b: 950, c: 900 });
  });
  it('ba tây winner is paid 3x each bet, capped at what the loser has', () => {
    const s = round({ a: 'J♠ Q♣ K♦', b: '9♠ 10♣ J♦', c: '4♠ 10♣ J♦' }, { a: 10, b: 50, c: 100 }, { a: 1000, b: 1000, c: 200 });
    expect(s.result?.baTay).toBe(true);
    expect(s.chips).toEqual({ a: 1000 + 150 + 200, b: 850, c: 0 });
    expect(s.out).toEqual(['c']);
  });
  it('time-outs bet the minimum, then reveal everyone', () => {
    let s = initState(P, {});
    s = reduce(s, { type: 'arm', now: 0 }, 'a');
    s = reduce(s, { type: 'bet', amount: 100, seed: 3, now: 10 }, 'a');
    s = reduce(s, { type: 'timeout', key: phaseKey(s), seed: 4, now: 100 }, 'b'); // too early: ignored
    expect(s.phase).toBe('bet');
    s = reduce(s, { type: 'timeout', key: phaseKey(s), seed: 4, now: BET_MS + 10 }, 'b');
    expect(s.phase).toBe('reveal');
    expect(s.bets).toEqual({ a: 100, b: 10, c: 10 });
    const stale = reduce(s, { type: 'timeout', key: '1:bet', seed: 5, now: 1e9 }, 'c');
    expect(stale).toBe(s);
    s = reduce(s, { type: 'timeout', key: phaseKey(s), seed: 5, now: BET_MS + 10 + REVEAL_MS }, 'c');
    expect(s.phase).toBe('result');
  });
  it('next round drops broke players; the match ends after the last round or with one player left', () => {
    let s = round({ a: 'J♠ Q♣ K♦', b: '9♠ 10♣ J♦', c: '4♠ 10♣ J♦' }, { a: 10, b: 50, c: 100 }, { a: 1000, b: 1000, c: 200 });
    s = reduce(s, { type: 'next', now: 1 }, 'a');
    expect(s.round).toBe(2);
    expect(s.seated).toEqual(['a', 'b']);
    expect(betRange(s, 'c')).toEqual([0, 0]);
    let last: BState = { ...s, phase: 'result', round: 5 };
    expect(isLast(last)).toBe(true);
    last = reduce(last, { type: 'next', now: 1 }, 'a');
    expect(last.phase).toBe('end');
    const again = reduce(last, { type: 'rematch', now: 9 }, 'a');
    expect(again.round).toBe(1);
    expect(again.chips.a).toBe(1000);
    expect(again.out).toEqual([]);
  });
});

describe('tie-break', () => {
  it('A is the lowest card, below 2', () => {
    // both hands are nút 6 with no other difference but the top card: A♣ 2♠ 3♦ vs 2♠ 4♣ 10♦ (2+4+0 = 6)
    expect(h('A♣ 2♠ 3♦').score).toBe(6);
    expect(h('2♠ 4♣ 10♦').score).toBe(6);
    expect(h('2♠ 4♣ 10♦').key).toBeGreaterThan(h('A♣ 2♠ 3♦').key);
  });
});
