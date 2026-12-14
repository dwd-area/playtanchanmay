import { describe, expect, it } from 'vitest';
import { QSETS } from './questions';
import {
  agentCount,
  agentStart,
  evaluate,
  groupSize,
  init,
  makeIds,
  MAX_ROUNDS,
  MODE_LIST,
  MODES,
  reduce,
  targetOf,
  teamStart,
  validIds,
  type IAction,
  type IState,
  type Mode,
} from './logic';

const P = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
const T0 = 1_000_000;
const act = (s: IState, a: IAction, who: string) => reduce(s, a, who);

/** A running game with fixed identities (0 = A, 1 = B, 2 = C), at the identity reveal. */
function fixed(ids: number[][], mode: Mode): IState {
  let s = act(init(P), { type: 'deal', seed: 5 }, 'p1');
  s = { ...s, mode, teams: MODES[mode].teams, ids: Object.fromEntries(P.map((p, i) => [p, ids[i]])) };
  for (const p of P) s = act(s, { type: 'ready', now: T0 }, p);
  return s;
}

/** Plays one round from the answer phase to the prediction result. `picks` are player numbers (1..7). */
function playRound(s: IState, picks: Record<number, number[]>): IState {
  for (const p of P) s = act(s, { type: 'answer', text: `answer of ${p}`, qi: 0, now: T0 }, p);
  expect(s.phase).toBe('debate');
  for (const p of P) s = act(s, { type: 'ready', now: T0 }, p);
  expect(s.phase).toBe('predict');
  P.forEach((p, i) => {
    s = act(s, { type: 'lock', picks: (picks[i + 1] ?? []).map((n) => `p${n}`), now: T0 }, p);
  });
  return s;
}

describe('questions', () => {
  it('has distinct sets with three questions each', () => {
    expect(QSETS.length).toBeGreaterThanOrEqual(MAX_ROUNDS);
    for (const q of QSETS) expect(new Set(q.q).size).toBe(3);
  });
});

describe('dealing', () => {
  it('makes valid identities for every mode and many seeds', () => {
    for (const mode of MODE_LIST) {
      for (let seed = 1; seed <= 300; seed++) {
        let a = seed >>> 0;
        const rand = () => {
          a = (a + 0x6d2b79f5) >>> 0;
          let t = a;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
        const ids = makeIds(P, mode, rand);
        const { teams, da } = MODES[mode];
        expect(validIds(P, ids, teams)).toBe(true);
        const agents = P.filter((p) => ids[p].length === 2);
        expect(agents).toHaveLength(da);
        for (const p of P) expect(new Set(ids[p]).size).toBe(ids[p].length);
        for (const p of P) for (const t of ids[p]) expect(t).toBeLessThan(teams);
        if (teams === 2) for (const p of agents) expect(ids[p]).toEqual([0, 1]);
        else expect(new Set(agents.map((p) => [...ids[p]].sort().join())).size).toBe(da);
      }
    }
  });

  it('is deterministic for a seed and needs 7 players', () => {
    const a = act(init(P), { type: 'deal', seed: 42 }, 'p1');
    const b = act(init(P), { type: 'deal', seed: 42 }, 'p2');
    expect(a).toEqual(b);
    expect(() => act(init(P.slice(0, 5)), { type: 'deal', seed: 1 }, 'p1')).toThrow();
    expect(() => act(init([...P, 'p8']), { type: 'deal', seed: 1 }, 'p1')).toThrow();
  });

  it('works with 6 players in every mode', () => {
    const six = P.slice(0, 6);
    for (const mode of MODE_LIST) {
      for (let seed = 1; seed <= 100; seed++) {
        const s = act(init(six, { mode }), { type: 'deal', seed }, 'p1');
        expect(validIds(six, s.ids, s.teams)).toBe(true);
        expect(agentCount(s)).toBe(MODES[mode].da);
        for (const p of six) expect(targetOf(s, p).length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('can force a mode', () => {
    for (const mode of MODE_LIST) {
      const s = act(init(P, { mode }), { type: 'deal', seed: 9 }, 'p1');
      expect(s.mode).toBe(mode);
      expect(s.teams).toBe(MODES[mode].teams);
      expect(agentCount(s)).toBe(MODES[mode].da);
    }
  });
});

describe('targets and start rounds', () => {
  it('normal players name the others of their identity, double agents the other double agents', () => {
    const s = fixed([[0, 1], [1, 2], [0], [0], [1], [2], [2]], 'agent');
    expect(targetOf(s, 'p3').sort()).toEqual(['p1', 'p4']);
    expect(targetOf(s, 'p5').sort()).toEqual(['p1', 'p2']);
    expect(targetOf(s, 'p6').sort()).toEqual(['p2', 'p7']);
    expect(targetOf(s, 'p1')).toEqual(['p2']);
    expect(targetOf(s, 'p2')).toEqual(['p1']);
    expect([0, 1, 2].map((t) => groupSize(s, t))).toEqual([3, 3, 3]);
    expect(agentCount(s)).toBe(2);
  });
  it('follows the start-round table', () => {
    expect([1, 2, 3, 5].map(teamStart)).toEqual([2, 1, 1, 1]);
    expect([2, 3].map(agentStart)).toEqual([3, 2]);
  });
});

describe('simulated game 1: Double Agent', () => {
  it('teams A and B win in round 2; the double agents are not counted before round 3', () => {
    let s = fixed([[0, 1], [1, 2], [0], [0], [1], [2], [2]], 'agent');
    s = playRound(s, { 1: [5], 2: [6], 3: [1, 4], 4: [2, 3], 5: [1, 4], 6: [2, 7], 7: [2, 3] });
    expect(s.phase).toBe('result');
    expect(s.winners).toEqual([]);
    s = act(s, { type: 'next', seed: 3, now: T0 }, 'p1');
    expect(s.round).toBe(2);
    expect(s.phase).toBe('answer');
    s = playRound(s, { 1: [2], 2: [1], 3: [1, 4], 4: [1, 3], 5: [1, 2], 6: [2, 7], 7: [6] });
    expect(s.phase).toBe('end');
    expect(s.winners).toEqual(['t0', 't1']);
  });
});

describe('simulated game 2: Chaos', () => {
  it('teams A and B and the double agents win in round 2; team C fails', () => {
    let s = fixed([[0, 1], [1, 2], [0, 2], [0], [1], [2], [2]], 'chaos');
    expect([0, 1, 2].map((t) => groupSize(s, t))).toEqual([3, 3, 4]);
    s = playRound(s, { 1: [2, 3], 2: [1, 6], 3: [1, 2], 4: [1, 3], 5: [1, 2], 6: [2, 3, 7], 7: [2, 7] });
    expect(s.phase).toBe('result');
    s = act(s, { type: 'next', seed: 3, now: T0 }, 'p1');
    s = playRound(s, { 1: [2, 3], 2: [1, 3], 3: [1, 2], 4: [1, 3], 5: [1, 2], 6: [2, 3, 7], 7: [1, 2, 6] });
    expect(s.phase).toBe('end');
    expect(s.winners).toEqual(['t0', 't1', 'da']);
  });
});

describe('a game of 6', () => {
  it('plays to a win with 6 players', () => {
    const six = P.slice(0, 6);
    let s = act(init(six, { mode: 'classic' }), { type: 'deal', seed: 5 }, 'p1');
    s = { ...s, ids: { p1: [0], p2: [0], p3: [1], p4: [1], p5: [2], p6: [2] } };
    for (const p of six) s = act(s, { type: 'ready', now: T0 }, p);
    for (const p of six) s = act(s, { type: 'answer', text: 'a', qi: 0, now: T0 }, p);
    for (const p of six) s = act(s, { type: 'ready', now: T0 }, p);
    const picks: Record<string, string[]> = { p1: ['p2'], p2: ['p1'], p3: ['p4'], p4: ['p3'], p5: ['p6'], p6: ['p5'] };
    for (const p of six) s = act(s, { type: 'lock', picks: picks[p], now: T0 }, p);
    expect(s.phase).toBe('end');
    expect(s.winners).toEqual(['t0', 't1', 't2']);
  });
});

describe('rounds and endings', () => {
  it('ends in a draw after round 5 with nobody winning', () => {
    let s = fixed([[0], [0], [0], [1], [1], [2], [2]], 'classic');
    for (let r = 1; r <= MAX_ROUNDS; r++) {
      s = playRound(s, {});
      if (r < MAX_ROUNDS) {
        expect(s.phase).toBe('result');
        s = act(s, { type: 'next', seed: r, now: T0 }, 'p1');
      }
    }
    expect(s.phase).toBe('end');
    expect(s.winners).toEqual([]);
    expect(s.round).toBe(MAX_ROUNDS);
  });

  it('classic: all three teams can win together in round 1', () => {
    let s = fixed([[0], [0], [0], [1], [1], [2], [2]], 'classic');
    s = playRound(s, { 1: [2, 3], 2: [1, 3], 3: [1, 2], 4: [5], 5: [4], 6: [7], 7: [6] });
    expect(s.winners).toEqual(['t0', 't1', 't2']);
  });

  it('needs an exact match: a missing or extra name is wrong', () => {
    let s = fixed([[0], [0], [1], [1], [2], [2], [2]], 'classic');
    s = playRound(s, { 1: [2], 2: [1, 3], 3: [4], 4: [3], 5: [6, 7], 6: [5, 7], 7: [5, 6] });
    expect(s.winners).toEqual(['t1', 't2']);
  });

  it('a double agent who holds an identity counts for the team to name, not to win', () => {
    // Team B (p5) must name the double agent p1 as well as p2.
    const s = fixed([[0, 1], [1, 2], [0], [0], [1], [2], [2]], 'agent');
    expect(targetOf(s, 'p5').sort()).toEqual(['p1', 'p2']);
  });
});

describe('actions', () => {
  it('blocks actions in the wrong phase and double submissions', () => {
    let s = fixed([[0], [0], [0], [1], [1], [2], [2]], 'classic');
    expect(s.phase).toBe('answer');
    expect(() => act(s, { type: 'lock', picks: [], now: T0 }, 'p1')).toThrow();
    s = act(s, { type: 'answer', text: ' hi ', qi: 0, now: T0 }, 'p1');
    expect(s.answers.p1.text).toBe('hi');
    expect(() => act(s, { type: 'answer', text: 'again', qi: 0, now: T0 }, 'p1')).toThrow();
    expect(() => act(s, { type: 'answer', text: 'x', qi: 1, now: T0 }, 'p2')).toThrow(); // normal players have one question
    expect(() => act(s, { type: 'ready', now: T0 }, 'p2')).toThrow();
    expect(() => act(s, { type: 'ready', now: T0 }, 'outsider')).toThrow();
  });

  it('lets a double agent answer either of their two questions', () => {
    let s = fixed([[0, 1], [1, 2], [0], [0], [1], [2], [2]], 'agent');
    s = act(s, { type: 'answer', text: 'second', qi: 1, now: T0 }, 'p1');
    expect(s.answers.p1.qi).toBe(1);
    expect(() => act(s, { type: 'answer', text: 'x', qi: 2, now: T0 }, 'p2')).toThrow();
  });

  it('publishes answers without questions, in random order, to everybody', () => {
    let s = fixed([[0], [0], [0], [1], [1], [2], [2]], 'classic');
    for (const p of P) s = act(s, { type: 'answer', text: `by ${p}`, qi: 0, now: T0 }, p);
    expect(s.shown.map((x) => x.id).sort()).toEqual(P);
    expect(s.shown.find((x) => x.id === 'p3')!.text).toBe('by p3');
  });

  it('ignores self and unknown names in a prediction and only locks once', () => {
    let s = fixed([[0], [0], [0], [1], [1], [2], [2]], 'classic');
    for (const p of P) s = act(s, { type: 'answer', text: 'a', qi: 0, now: T0 }, p);
    for (const p of P) s = act(s, { type: 'ready', now: T0 }, p);
    s = act(s, { type: 'lock', picks: ['p1', 'p2', 'p2', 'zzz'], now: T0 }, 'p1');
    expect(s.picks.p1).toEqual(['p2']);
    expect(() => act(s, { type: 'lock', picks: [], now: T0 }, 'p1')).toThrow();
  });

  it('moves on when time is up, with missing answers and predictions counting as empty', () => {
    let s = fixed([[0], [0], [0], [1], [1], [2], [2]], 'classic');
    expect(() => act(s, { type: 'timeup', now: T0 }, 'p1')).toThrow(); // too early
    s = act(s, { type: 'timeup', now: s.endsAt }, 'p1');
    expect(s.phase).toBe('debate');
    expect(s.shown).toHaveLength(7);
    expect(s.shown.every((x) => x.text === '')).toBe(true);
    s = act(s, { type: 'timeup', now: s.endsAt }, 'p2');
    expect(s.phase).toBe('predict');
    s = act(s, { type: 'timeup', now: s.endsAt }, 'p3');
    expect(s.phase).toBe('result');
    expect(s.winners).toEqual([]);
  });

  it('a player who left no longer holds the game up and is not needed to win', () => {
    let s = fixed([[0], [0], [0], [1], [1], [2], [2]], 'classic');
    s = act(s, { type: 'drop', id: 'p7', now: T0 }, 'p1');
    for (const p of P.slice(0, 6)) s = act(s, { type: 'answer', text: 'a', qi: 0, now: T0 }, p);
    expect(s.phase).toBe('debate');
    expect(s.shown).toHaveLength(6);
    expect(() => act(s, { type: 'ready', now: T0 }, 'p7')).toThrow();
    for (const p of P.slice(0, 6)) s = act(s, { type: 'ready', now: T0 }, p);
    const picks: Record<string, string[]> = { p1: ['p2', 'p3'], p2: ['p1', 'p3'], p3: ['p1', 'p2'], p4: ['p5'], p5: ['p4'], p6: ['p7'] };
    for (const p of P.slice(0, 6)) s = act(s, { type: 'lock', picks: picks[p], now: T0 }, p);
    expect(evaluate(s)).toEqual(['t0', 't1', 't2']);
  });

  it('plays again from the end with a new deal', () => {
    let s = fixed([[0], [0], [0], [1], [1], [2], [2]], 'classic');
    s = playRound(s, { 1: [2, 3], 2: [1, 3], 3: [1, 2], 4: [5], 5: [4], 6: [7], 7: [6] });
    expect(s.phase).toBe('end');
    const n = act(s, { type: 'next', seed: 77, now: T0 }, 'p1');
    expect(n.phase).toBe('reveal');
    expect(n.round).toBe(1);
    expect(n.games).toBe(s.games + 1);
    expect(n.picks).toEqual({});
  });
});
