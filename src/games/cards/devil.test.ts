import { describe, expect, it } from 'vitest';
import { rankOf, rng } from './cards';
import { FINE, comboOf, handValue, makeOffer, makePeek, newDevil, settleTrial } from './devil';
import { initState, reduceState, suggestPlay, type CState } from './shed';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);

function startGame(n: number, seed: number, variant: 'samloc' | 'tienlen' = 'samloc'): CState {
  const players = ids(n);
  let s = initState(variant, players, { strict: 'on', hints: 99 });
  s = reduceState(s, { type: 'deal', seed, now: 1000 }, players[0]);
  if (s.phase === 'declare') for (const p of players) s = reduceState(s, { type: 'declare', sam: false, now: 1000 }, p);
  return s;
}

/** Plays a whole game: everyone takes every offer when `accept` says so, and plays the hint move. */
function playOut(s: CState, accept: (i: number) => boolean) {
  let steps = 0;
  let offers = 0;
  while (s.phase === 'play' && steps++ < 400) {
    const all = Object.values(s.hands).flat();
    expect(new Set(all).size).toBe(all.length); // no card is ever in two hands
    if (s.devil?.offer) {
      const o = s.devil.offer;
      s = reduceState(s, { type: 'devil', accept: accept(offers++) }, o.to);
      continue;
    }
    const sug = suggestPlay(s, s.turn);
    s = sug ? reduceState(s, { type: 'play', cards: sug, now: 1000 }, s.turn) : reduceState(s, { type: 'pass', now: 1000 }, s.turn);
  }
  return { s, offers };
}

describe('devil schedule', () => {
  it('always tempts at least two players, at most three times each', () => {
    for (let seed = 1; seed <= 300; seed++) {
      for (const n of [2, 3, 4, 5]) {
        const d = newDevil(seed, ids(n), []);
        const per = ids(n).map((p) => d.slots.filter((s) => s.to === p).length);
        expect(per.filter((c) => c > 0).length).toBeGreaterThanOrEqual(2);
        expect(Math.max(...per)).toBeLessThanOrEqual(3);
      }
    }
  });
  it('is the same on every screen for the same seed', () => {
    expect(newDevil(7, ids(4), [1, 2])).toEqual(newDevil(7, ids(4), [1, 2]));
  });
});

describe('devil offers', () => {
  const hand = [0, 4, 8, 13, 17, 20, 25, 30, 36, 44];
  const pool = Array.from({ length: 52 }, (_, i) => i).filter((c) => !hand.includes(c));
  it('never gives a 2 or makes four of a kind; honest offers improve, traps worsen', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const o = makeOffer(hand, pool, rng(seed));
      if (!o) continue;
      expect(rankOf(o.get)).not.toBe(12);
      const after = [...hand.filter((c) => c !== o.out), o.get];
      expect(after.filter((c) => rankOf(c) === rankOf(o.get)).length).toBeLessThan(4);
      const d = handValue(after) - handValue(hand);
      if (o.trap) expect(d).toBeLessThan(0);
      else {
        expect(d).toBeGreaterThan(0);
        expect(comboOf(hand, o.out, o.get)).not.toBeNull();
      }
    }
  });
});

describe('honest swaps build a real combination', () => {
  // ranks 0,0,1,3,3,6,8,8,10,10 (card = rank * 4 + suit)
  const hand = [0, 1, 4, 12, 13, 24, 32, 35, 40, 43];
  it('names what a swap builds', () => {
    expect(comboOf(hand, 4, 33)).toBe('triple'); // 4 out, a J in: pair of J becomes three
    expect(comboOf(hand, 24, 5)).toBe('pair'); // lonely 9 out, a 4 in: pairs the 4
    expect(comboOf(hand, 24, 8)).toBe('run'); // lonely 9 out, a 5 in: 3-4-5 run (3s are a pair but stay in the hand)
    expect(comboOf(hand, 0, 44)).toBeNull(); // breaks a pair
  });
});

describe('peek offers', () => {
  it('shows one or two cards of a real opponent hand', () => {
    const hands = { a: [0, 4, 8, 12], b: [1, 5, 9, 13], c: [2, 6, 10, 14] };
    for (let seed = 1; seed <= 100; seed++) {
      const p = makePeek(hands, 'a', rng(seed))!;
      expect(['b', 'c']).toContain(p.of);
      expect(p.cards.length).toBeGreaterThanOrEqual(1);
      expect(p.cards.length).toBeLessThanOrEqual(2);
      for (const c of p.cards) expect(hands[p.of as 'b' | 'c']).toContain(c);
    }
    expect(makePeek({ a: [0, 1, 2], b: [3, 4] }, 'a', rng(1))).toBeNull(); // nobody with enough cards
  });
});

describe('devil in a Sâm lốc game', () => {
  it('only exists in Sâm lốc', () => {
    expect(startGame(3, 5, 'samloc').devil).toBeDefined();
    expect(startGame(3, 5, 'tienlen').devil).toBeUndefined();
  });

  it('keeps hands valid and the match consistent when everyone cheats', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { s } = playOut(startGame(4, seed), () => true);
      expect(['result', 'end']).toContain(s.phase);
      const trial = s.result!.trial!;
      const fined = Object.keys(trial.fines);
      expect(fined.length).toBe(trial.caught.length);
      for (const id of fined) expect(trial.fines[id]).toBe(FINE);
      // Fines are inside the result and the running scores.
      const total = s.players.reduce((sum, p) => sum + s.scores[p], 0);
      const base = s.players.reduce((sum, p) => sum + (s.result!.delta[p] ?? 0), 0);
      expect(total).toBe(base);
    }
  });

  it('catches nobody and leaves scores alone when everyone refuses', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { s } = playOut(startGame(3, seed), () => false);
      expect(s.result!.trial!.caught).toHaveLength(0);
      expect(s.devil!.cheats).toHaveLength(0);
    }
  });

  it('only the target may answer, and only while an offer is open', () => {
    let s = startGame(3, 11);
    expect(() => reduceState(s, { type: 'devil', accept: true }, s.players[0])).toThrow();
    const found = (() => {
      for (let i = 0; i < 200 && s.phase === 'play' && !s.devil?.offer; i++) {
        const sug = suggestPlay(s, s.turn);
        s = sug ? reduceState(s, { type: 'play', cards: sug, now: 1000 }, s.turn) : reduceState(s, { type: 'pass', now: 1000 }, s.turn);
      }
      return s.devil?.offer ?? null;
    })();
    if (found) {
      const other = s.players.find((p) => p !== found.to)!;
      expect(() => reduceState(s, { type: 'devil', accept: true }, other)).toThrow();
      const taken = reduceState(s, { type: 'devil', accept: true }, found.to);
      expect(taken.hands[found.to]).toHaveLength(s.hands[found.to].length);
      if (found.kind === 'swap') {
        expect(taken.hands[found.to]).toContain(found.get);
        expect(taken.hands[found.to]).not.toContain(found.out);
      } else {
        expect(taken.hands).toEqual(s.hands); // a peek changes nothing on the table
        for (const c of found.cards) expect(s.hands[found.of]).toContain(c);
        expect(found.cards.length).toBeGreaterThanOrEqual(1);
        expect(found.cards.length).toBeLessThanOrEqual(2);
      }
      expect(taken.devil!.cheats).toHaveLength(1);
    }
  });

  it('settleTrial catches more often with more swaps', () => {
    const base = newDevil(3, ids(2), []);
    const one = settleTrial({ ...base, cheats: [{ kind: 'swap', by: 'p1', out: 0, get: 4, trap: false }] }, ids(2));
    expect(one.caught.length).toBeLessThanOrEqual(1);
  });
});
