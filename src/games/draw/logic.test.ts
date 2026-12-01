import { describe, expect, it } from 'vitest';
import { init, mask, normalize, reduce, ROUND_MS, ROUNDS, type DrawState } from './logic';

const [A, B, C] = ['a', 'b', 'c'];
const T0 = 1_000_000;
const started = (): DrawState => reduce(init([A, B, C]), { type: 'begin', word: 'Con mèo', now: T0 }, A);

describe('draw: helpers', () => {
  it('normalizes case, accents and spacing', () => {
    expect(normalize('  Con   MÈO ')).toBe('con meo');
    expect(normalize('Đèn bàn')).toBe('den ban');
    expect(normalize('cat!')).toBe('cat');
  });
  it('masks letters but keeps word breaks', () => {
    expect(mask('ab cd')).toBe('_ _   _ _');
  });
});

describe('draw: rules', () => {
  it('only the drawer can begin, and only from wait', () => {
    const s = init([A, B, C]);
    expect(() => reduce(s, { type: 'begin', word: 'x', now: T0 }, B)).toThrow();
    const r = started();
    expect(r.phase).toBe('draw');
    expect(r.endsAt).toBe(T0 + ROUND_MS);
    expect(r.turnId).toBe(1);
    expect(() => reduce(r, { type: 'begin', word: 'y', now: T0 }, A)).toThrow();
    expect(() => reduce(s, { type: 'begin', word: '  ', now: T0 }, A)).toThrow();
  });

  it('wrong guesses go to the feed, right ones are hidden and scored', () => {
    let s = started();
    s = reduce(s, { type: 'guess', text: 'dog', now: T0 + 1000 }, B);
    expect(s.feed[0]).toEqual({ id: B, text: 'dog', ok: false });
    s = reduce(s, { type: 'guess', text: 'con meo', now: T0 + 1000 }, B);
    expect(s.guessed).toEqual([B]);
    expect(s.feed[1]).toEqual({ id: B, text: '', ok: true });
    expect(s.scores[B]).toBeGreaterThan(90);
    expect(s.scores[A]).toBe(15);
    expect(s.phase).toBe('draw');
  });

  it('the drawer cannot guess, nobody guesses twice, late guesses are rejected', () => {
    let s = started();
    expect(() => reduce(s, { type: 'guess', text: 'x', now: T0 }, A)).toThrow();
    s = reduce(s, { type: 'guess', text: 'con meo', now: T0 }, B);
    expect(() => reduce(s, { type: 'guess', text: 'con meo', now: T0 }, B)).toThrow();
    expect(() => reduce(s, { type: 'guess', text: 'x', now: T0 + ROUND_MS + 5000 }, C)).toThrow();
  });

  it('later correct guesses score less', () => {
    let s = started();
    s = reduce(s, { type: 'guess', text: 'con meo', now: T0 + 1000 }, B);
    s = reduce(s, { type: 'guess', text: 'con meo', now: T0 + ROUND_MS - 1000 }, C);
    expect(s.scores[B]).toBeGreaterThan(s.scores[C]);
    expect(s.scores[C]).toBeGreaterThanOrEqual(10);
  });

  it('reveals when everyone guessed, or on time-up (not before)', () => {
    let s = started();
    s = reduce(s, { type: 'guess', text: 'con meo', now: T0 }, B);
    s = reduce(s, { type: 'guess', text: 'con meo', now: T0 }, C);
    expect(s.phase).toBe('reveal');

    const t = started();
    expect(() => reduce(t, { type: 'timeup', now: T0 + 1000 }, B)).toThrow();
    expect(reduce(t, { type: 'timeup', now: T0 + ROUND_MS }, B).phase).toBe('reveal');
  });

  it('rotates drawers, increases the round, then ends', () => {
    let s = init([A, B, C]);
    for (let turn = 0; turn < 3 * ROUNDS; turn++) {
      expect(s.phase).toBe('wait');
      s = reduce(s, { type: 'begin', word: 'w', now: T0 }, s.players[s.drawer]);
      s = reduce(s, { type: 'timeup', now: T0 + ROUND_MS }, B);
      s = reduce(s, { type: 'next' }, C);
    }
    expect(s.phase).toBe('end');
  });

  it('others may skip a drawer who has not started; the drawer may not', () => {
    const s = init([A, B, C]);
    expect(() => reduce(s, { type: 'skip' }, A)).toThrow();
    expect(reduce(s, { type: 'skip' }, B).drawer).toBe(1);
  });

  it('rejects non-players and resets cleanly', () => {
    const s = started();
    expect(() => reduce(s, { type: 'guess', text: 'x', now: T0 }, 'zzz')).toThrow();
    const r = reduce(s, { type: 'reset' }, A);
    expect(r.phase).toBe('wait');
    expect(r.scores).toEqual({ a: 0, b: 0, c: 0 });
  });
});

describe('custom word', () => {
  it('lets the drawer use their own word, trimmed and capped', () => {
    const s = reduce(init(['a', 'b']), { type: 'begin', word: '  Con mèo thần tài  ', now: 0 }, 'a');
    expect(s.phase).toBe('draw');
    expect(s.word).toBe('Con mèo thần tài');
    expect(reduce(s, { type: 'guess', text: 'con meo than tai', now: 1000 }, 'b').guessed).toEqual(['b']);
  });
  it('rejects an empty word', () => {
    expect(() => reduce(init(['a', 'b']), { type: 'begin', word: '   ', now: 0 }, 'a')).toThrow();
  });
});

describe('settings', () => {
  it('applies time, rounds and word mode; bad values fall back to defaults', () => {
    const s = init(['a', 'b'], { time: 30000, rounds: 1, words: 'custom' });
    expect([s.roundMs, s.rounds, s.wordMode]).toEqual([30000, 1, 'custom']);
    const d = init(['a', 'b'], { time: 5, rounds: 99, words: 'x' });
    expect([d.roundMs, d.rounds, d.wordMode]).toEqual([ROUND_MS, ROUNDS, 'choose']);
  });
  it('uses the chosen time and rounds', () => {
    let s = reduce(init(['a', 'b'], { time: 30000, rounds: 1 }), { type: 'begin', word: 'x', now: 0 }, 'a');
    expect(s.endsAt).toBe(30000);
    s = reduce(s, { type: 'timeup', now: 30000 }, 'b');
    s = reduce(reduce(s, { type: 'next' }, 'a'), { type: 'skip' }, 'a'); // b would draw next; a skips them: 1 round is over
    expect(s.phase).toBe('end');
  });
  it('enforces the word mode', () => {
    const custom = init(['a', 'b'], { words: 'custom' });
    expect(() => reduce(custom, { type: 'begin', word: 'x', now: 0 }, 'a')).toThrow();
    expect(reduce(custom, { type: 'begin', word: 'x', now: 0, custom: true }, 'a').phase).toBe('draw');
    const random = init(['a', 'b'], { words: 'random' });
    expect(() => reduce(random, { type: 'begin', word: 'x', now: 0, custom: true }, 'a')).toThrow();
  });
  it('play again keeps the settings', () => {
    const s = init(['a', 'b'], { time: 60000, rounds: 3, words: 'random' });
    const r = reduce(s, { type: 'reset' }, 'a');
    expect([r.roundMs, r.rounds, r.wordMode]).toEqual([60000, 3, 'random']);
  });
});
