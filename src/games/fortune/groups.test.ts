import { describe, expect, it } from 'vitest';
import { rng } from '../cards/cards';
import * as ball from '../ball/logic';
import * as lixi from '../lixi/logic';
import * as straw from '../straw/logic';
import * as wheel from '../wheel/logic';

describe('wheel', () => {
  it('cleans the options', () => {
    expect(wheel.cleanOptions(['  a ', '', 'b'.repeat(99), 3])).toEqual(['a', 'b'.repeat(40), '3']);
    expect(wheel.cleanOptions(Array.from({ length: 30 }, (_, i) => `x${i}`))).toHaveLength(wheel.MAX_OPTIONS);
    expect(wheel.cleanOptions('nope')).toEqual([]);
  });
  it('needs two options, then spins the same way for the same seed', () => {
    let s = wheel.init();
    expect(() => wheel.reduce(s, { type: 'spin', seed: 1 }, 'a')).toThrow();
    s = wheel.reduce(s, { type: 'set', options: ['x', 'y', 'z'] }, 'a');
    const a = wheel.reduce(s, { type: 'spin', seed: 42 }, 'a');
    const b = wheel.reduce(s, { type: 'spin', seed: 42 }, 'b');
    expect(a.spins[0].idx).toBe(b.spins[0].idx);
    expect(a.spins[0].name).toBe(s.options[a.spins[0].idx]);
    expect(a.count).toBe(1);
  });
  it('keeps the last 8 spins and covers every option over many seeds', () => {
    let s = wheel.reduce(wheel.init(), { type: 'set', options: ['a', 'b', 'c', 'd'] }, 'x');
    const hit = new Set<number>();
    for (let i = 0; i < 40; i++) {
      s = wheel.reduce(s, { type: 'spin', seed: i * 7919 }, 'x');
      hit.add(s.spins[s.spins.length - 1].idx);
    }
    expect(s.spins).toHaveLength(8);
    expect(s.count).toBe(40);
    expect(hit.size).toBe(4);
  });
});

describe('straw', () => {
  it('draws until every straw is taken, once per person', () => {
    let s = straw.reduce(straw.init(), { type: 'start', n: 3, seed: 5 }, 'a');
    expect(s.phase).toBe('draw');
    s = straw.reduce(s, { type: 'draw', idx: 1 }, 'a');
    expect(straw.reduce(s, { type: 'draw', idx: 0 }, 'a')).toBe(s); // a already drew
    expect(straw.reduce(s, { type: 'draw', idx: 1 }, 'b')).toBe(s); // straw taken
    expect(() => straw.reduce(s, { type: 'draw', idx: 9 }, 'b')).toThrow();
    s = straw.reduce(s, { type: 'draw', idx: 0 }, 'b');
    expect(s.phase).toBe('draw');
    s = straw.reduce(s, { type: 'draw', idx: 2 }, 'c');
    expect(s.phase).toBe('result');
    expect(['a', 'b', 'c']).toContain(s.picks[s.loser]);
  });
  it('rejects a bad number of straws and restarts', () => {
    expect(() => straw.reduce(straw.init(), { type: 'start', n: 1, seed: 1 }, 'a')).toThrow();
    expect(() => straw.reduce(straw.init(), { type: 'start', n: 99, seed: 1 }, 'a')).toThrow();
    const s = straw.reduce(straw.init(), { type: 'start', n: 4, seed: 1 }, 'a');
    expect(straw.reduce(s, { type: 'again' }, 'a').phase).toBe('setup');
  });
  it('the short straw can be any of them', () => {
    const seen = new Set<number>();
    for (let seed = 0; seed < 60; seed++) seen.add(straw.reduce(straw.init(), { type: 'start', n: 4, seed }, 'a').loser);
    expect(seen.size).toBe(4);
  });
});

describe('ball', () => {
  it('answers with one of the 20 answers, same seed same answer', () => {
    const a = ball.reduce(ball.init(), { type: 'ask', q: ' will it rain? ', seed: 9 }, 'a');
    const b = ball.reduce(ball.init(), { type: 'ask', q: 'x', seed: 9 }, 'b');
    expect(a.asks[0].q).toBe('will it rain?');
    expect(a.asks[0].a).toBe(b.asks[0].a);
    expect(a.asks[0].a).toBeGreaterThanOrEqual(0);
    expect(a.asks[0].a).toBeLessThan(ball.ANSWER_COUNT);
  });
  it('refuses an empty question and keeps 8', () => {
    expect(() => ball.reduce(ball.init(), { type: 'ask', q: '   ', seed: 1 }, 'a')).toThrow();
    let s = ball.init();
    for (let i = 0; i < 12; i++) s = ball.reduce(s, { type: 'ask', q: `q${i}`, seed: i }, 'a');
    expect(s.asks).toHaveLength(8);
    expect(s.count).toBe(12);
  });
});

describe('lixi', () => {
  it('splits so the amounts add up and every envelope has at least 1', () => {
    for (let seed = 0; seed < 200; seed++) {
      const total = 10 + (seed % 90);
      const count = 2 + (seed % 11);
      if (total < count) continue;
      const parts = lixi.split(total, count, rng(seed));
      expect(parts).toHaveLength(count);
      expect(parts.reduce((x, y) => x + y, 0)).toBe(total);
      expect(Math.min(...parts)).toBeGreaterThanOrEqual(1);
    }
  });
  it('plays a round: one envelope each, amounts hidden until opened, finish early', () => {
    let s = lixi.reduce(lixi.init(), { type: 'start', total: 100, count: 3, seed: 3 }, 'host');
    expect(s.phase).toBe('open');
    expect(s.envelopes.reduce((x, y) => x + y, 0)).toBe(100);
    s = lixi.reduce(s, { type: 'open', idx: 0 }, 'a');
    expect(lixi.reduce(s, { type: 'open', idx: 1 }, 'a')).toBe(s); // a already opened one
    expect(lixi.reduce(s, { type: 'open', idx: 0 }, 'b')).toBe(s); // taken
    s = lixi.reduce(s, { type: 'open', idx: 2 }, 'b');
    s = lixi.reduce(s, { type: 'finish' }, 'a');
    expect(s.phase).toBe('done');
    const s2 = lixi.reduce(lixi.reduce(lixi.reduce(lixi.reduce(lixi.init(), { type: 'start', total: 30, count: 3, seed: 1 }, 'h'), { type: 'open', idx: 0 }, 'a'), { type: 'open', idx: 1 }, 'b'), { type: 'open', idx: 2 }, 'c');
    expect(s2.phase).toBe('done');
  });
  it('rejects bad settings and cannot finish before anyone opens', () => {
    expect(() => lixi.reduce(lixi.init(), { type: 'start', total: 5, count: 3, seed: 1 }, 'a')).toThrow();
    expect(() => lixi.reduce(lixi.init(), { type: 'start', total: 100, count: 1, seed: 1 }, 'a')).toThrow();
    const s = lixi.reduce(lixi.init(), { type: 'start', total: 100, count: 3, seed: 1 }, 'a');
    expect(lixi.reduce(s, { type: 'finish' }, 'a')).toBe(s);
  });
});

import * as chinese from '../chinese/logic';
import * as daily from '../daily/logic';
import * as duyen from '../duyen/logic';
import * as zodiac from '../zodiac/logic';
import { dailyReading, totalStars } from './daily';

describe('daily reading', () => {
  it('is the same for the same person and day, and stays in range', () => {
    const a = dailyReading('user-1', '2026-12-07');
    expect(dailyReading('user-1', '2026-12-07')).toEqual(a);
    expect(dailyReading('user-1', '2026-12-08')).not.toEqual(a);
    expect(a.number).toBeGreaterThanOrEqual(1);
    expect(a.number).toBeLessThanOrEqual(99);
    expect(totalStars(a)).toBeGreaterThanOrEqual(4);
    expect(totalStars(a)).toBeLessThanOrEqual(20);
  });
});

describe('sharing results', () => {
  it('daily: validates and stores per person', () => {
    const s = daily.reduce(daily.init(), { type: 'share', day: '2026-12-07', stars: 12 }, 'a');
    expect(s.shared.a).toEqual({ day: '2026-12-07', stars: 12 });
    expect(() => daily.reduce(s, { type: 'share', day: 'today', stars: 12 }, 'a')).toThrow();
    expect(() => daily.reduce(s, { type: 'share', day: '2026-12-07', stars: 99 }, 'a')).toThrow();
  });
  it('zodiac and chinese: only derived values in range', () => {
    expect(zodiac.reduce(zodiac.init(), { type: 'share', sign: 11 }, 'a').signs.a).toBe(11);
    expect(() => zodiac.reduce(zodiac.init(), { type: 'share', sign: 12 }, 'a')).toThrow();
    expect(chinese.reduce(chinese.init(), { type: 'share', chi: 4, napAm: 29 }, 'a').shared.a).toEqual({ chi: 4, napAm: 29 });
    expect(() => chinese.reduce(chinese.init(), { type: 'share', chi: 12, napAm: 0 }, 'a')).toThrow();
    expect(() => chinese.reduce(chinese.init(), { type: 'share', chi: 0, napAm: 30 }, 'a')).toThrow();
  });
  it('duyen: join, leave, and no extra fields kept', () => {
    let s = duyen.reduce(duyen.init(), { type: 'join', profile: { sign: 1, chi: 2, napAm: 3, birth: '1990-01-01' } as never }, 'a');
    expect(s.profiles.a).toEqual({ sign: 1, chi: 2, napAm: 3 });
    expect(() => duyen.reduce(s, { type: 'join', profile: { sign: 99, chi: 0, napAm: 0 } }, 'b')).toThrow();
    s = duyen.reduce(s, { type: 'leave' }, 'a');
    expect(s.profiles).toEqual({});
  });
});
