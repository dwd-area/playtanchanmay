import { describe, expect, it } from 'vitest';
import { RANK_LABELS, SUIT_LABELS } from '../cards/cards';
import { best, catOf, eval5, initState, isLast, minRaiseTo, pot, reduce, suggest, type PState } from './logic';

const c = (s: string) => RANK_LABELS.indexOf(s.slice(0, -1)) * 4 + SUIT_LABELS.indexOf(s.slice(-1));
const cs = (s: string) => s.split(' ').map(c);
const sc = (s: string) => eval5(cs(s));
const total = (s: PState) => Object.values(s.chips).reduce((a, b) => a + b, 0) + (s.phase === 'bet' ? pot(s) : 0);

describe('hand ranking', () => {
  it('orders the categories', () => {
    const order = ['A♠ K♣ 9♦ 5♥ 3♠', 'A♠ A♣ 9♦ 5♥ 3♠', 'A♠ A♣ 9♦ 9♥ 3♠', '7♠ 7♣ 7♦ 5♥ 3♠', '5♠ 6♣ 7♦ 8♥ 9♠', 'A♠ 9♠ 7♠ 5♠ 3♠', 'K♠ K♣ K♦ 5♥ 5♠', '9♠ 9♣ 9♦ 9♥ 3♠', '5♠ 6♠ 7♠ 8♠ 9♠'];
    const scores = order.map(sc);
    expect(scores).toEqual([...scores].sort((a, b) => a - b));
    expect(order.map((h) => catOf(sc(h)))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('wheel is the lowest straight, ace-high the highest', () => {
    expect(catOf(sc('A♠ 2♣ 3♦ 4♥ 5♠'))).toBe(4);
    expect(sc('A♠ 2♣ 3♦ 4♥ 5♠')).toBeLessThan(sc('2♠ 3♣ 4♦ 5♥ 6♠'));
    expect(sc('10♠ J♣ Q♦ K♥ A♠')).toBeGreaterThan(sc('9♠ 10♣ J♦ Q♥ K♠'));
  });
  it('kickers decide', () => {
    expect(sc('A♠ A♣ K♦ 5♥ 3♠')).toBeGreaterThan(sc('A♦ A♥ Q♦ J♥ 10♠'));
    expect(sc('K♠ K♣ 5♦ 5♥ 3♠')).toBeGreaterThan(sc('Q♠ Q♣ J♦ J♥ A♠'));
  });
  it('best of seven', () => {
    expect(catOf(best(cs('A♠ K♠ Q♠ J♠ 10♠ 2♦ 2♣')))).toBe(8);
    expect(catOf(best(cs('A♠ A♣ A♦ K♠ K♣ 2♦ 3♣')))).toBe(6);
  });
});

const P = ['a', 'b', 'c'];
const start = (n = 3, o = {}) => reduce(initState(P.slice(0, n), { chips: 1000, blind: 10, hands: 10, ...o }), { type: 'deal', seed: 5, now: 1000 }, 'a');

describe('betting', () => {
  it('posts blinds and starts left of the big blind', () => {
    const s = start();
    expect([s.button, s.sbId, s.bbId, s.toAct]).toEqual(['a', 'b', 'c', 'a']);
    expect(s.put).toEqual({ b: 10, c: 20 });
    expect(s.currentBet).toBe(20);
    expect(total(s)).toBe(3000);
  });
  it('heads-up: the button is the small blind and acts first before the flop', () => {
    const s = start(2);
    expect([s.sbId, s.bbId, s.toAct]).toEqual(['a', 'b', 'a']);
  });
  it('ignores out-of-turn actions and rejects illegal ones', () => {
    const s = start();
    expect(reduce(s, { type: 'fold', now: 1 }, 'b')).toBe(s);
    expect(() => reduce(s, { type: 'check', now: 1 }, 'a')).toThrow();
    expect(() => reduce(s, { type: 'raise', to: 30, now: 1 }, 'a')).toThrow(); // min raise is to 40
    expect(() => reduce(s, { type: 'raise', to: 5000, now: 1 }, 'a')).toThrow();
    expect(minRaiseTo(s)).toBe(40);
  });
  it('plays through all streets to a showdown and keeps the chip total', () => {
    let s = start();
    s = reduce(s, { type: 'call', now: 2 }, 'a');
    s = reduce(s, { type: 'call', now: 2 }, 'b');
    expect(s.street).toBe('preflop'); // big blind still has the option
    s = reduce(s, { type: 'check', now: 2 }, 'c');
    expect(s.street).toBe('flop');
    expect(s.board).toHaveLength(3);
    expect(s.toAct).toBe('b'); // first after the button
    for (const street of ['flop', 'turn', 'river']) {
      expect(s.street).toBe(street);
      for (const p of ['b', 'c', 'a']) s = reduce(s, { type: 'check', now: 3 }, p);
    }
    expect(s.phase).toBe('result');
    expect(s.result?.kind).toBe('showdown');
    expect(s.board).toHaveLength(5);
    expect(total(s)).toBe(3000);
    expect(Object.values(s.result!.delta).reduce((x, y) => x + y, 0)).toBe(0);
  });
  it('a raise reopens the action; fold-out gives the pot to the last player', () => {
    let s = start();
    s = reduce(s, { type: 'raise', to: 60, now: 2 }, 'a');
    s = reduce(s, { type: 'fold', now: 2 }, 'b');
    s = reduce(s, { type: 'fold', now: 2 }, 'c');
    expect(s.phase).toBe('result');
    expect(s.result?.kind).toBe('fold');
    expect(s.chips).toEqual({ a: 1030, b: 990, c: 980 });
  });
  it('all-in runs the board out and side pots keep chips conserved', () => {
    let s = initState(P, { chips: 1000, blind: 10 });
    s.chips = { a: 100, b: 500, c: 1000 };
    s = reduce(s, { type: 'deal', seed: 11, now: 1 }, 'a');
    const sum = 1600;
    s = reduce(s, { type: 'allin', now: 2 }, 'a'); // 100
    s = reduce(s, { type: 'allin', now: 2 }, 'b'); // 500
    s = reduce(s, { type: 'call', now: 2 }, 'c');
    expect(s.phase).toBe('result');
    expect(s.board).toHaveLength(5);
    expect(s.result!.pots.reduce((x, p) => x + p.amount, 0)).toBe(100 * 3 + 400 * 2);
    expect(Object.values(s.chips).reduce((x, y) => x + y, 0)).toBe(sum);
  });
  it('time-out checks when free, folds otherwise', () => {
    let s = reduce(initState(P, { chips: 1000, blind: 10, timer: 20000 }), { type: 'deal', seed: 5, now: 1000 }, 'a');
    expect(s.endsAt).toBe(21000);
    expect(reduce(s, { type: 'timeout', turnNo: s.turnNo, now: 2000 }, 'b')).toBe(s); // too early
    s = reduce(s, { type: 'timeout', turnNo: s.turnNo, now: 21000 }, 'b');
    expect(s.folded).toEqual(['a']);
  });
});

describe('match', () => {
  it('moves the button, drops broke players, ends after the last hand', () => {
    let s = start(2, { hands: 0 });
    s = reduce(s, { type: 'allin', now: 2 }, 'a');
    s = reduce(s, { type: 'call', now: 2 }, 'b');
    expect(s.phase).toBe('result');
    const split = s.chips.a === s.chips.b;
    if (!split) {
      expect(s.out).toHaveLength(1);
      expect(isLast(s)).toBe(true);
      s = reduce(s, { type: 'deal', seed: 1, now: 3 }, 'a');
      expect(s.phase).toBe('end');
      s = reduce(s, { type: 'deal', seed: 1, now: 3 }, 'a');
      expect(s.hand).toBe(1);
      expect(total(s)).toBe(2000);
    }
  });
  it('rotates the button between hands', () => {
    let s = start();
    s = reduce(s, { type: 'fold', now: 2 }, 'a');
    s = reduce(s, { type: 'fold', now: 2 }, 'b');
    s = reduce(s, { type: 'deal', seed: 9, now: 3 }, 'a');
    expect(s.hand).toBe(2);
    expect(s.button).toBe('b');
  });
});

describe('hint', () => {
  it('gives sane equity and a move', () => {
    let s = start();
    s.hole.a = cs('A♠ A♥');
    const h = suggest(s, 'a')!;
    expect(h.equity).toBeGreaterThan(0.6);
    s.hole.a = cs('7♠ 2♥');
    expect(suggest(s, 'a')!.equity).toBeLessThan(0.45);
  });
  it('counts hints against the budget', () => {
    let s = start(3, { hints: 3 });
    for (let i = 0; i < 5; i++) s = reduce(s, { type: 'hint' }, 'a');
    expect(s.hintsUsed.a).toBe(3);
  });
});
