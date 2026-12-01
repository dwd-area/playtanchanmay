import { describe, expect, it } from 'vitest';
import { ASPECT, HOLD_MS, init, pieceSize, reduce, scatter, SIZES, targetOf, type JigsawState } from './logic';

const [A, B] = ['a', 'b'];
const T0 = 1000;
const started = (size: 'easy' | 'medium' | 'hard' = 'easy'): JigsawState =>
  reduce(init([A, B]), { type: 'start', size, seed: 42, now: T0 }, A);

describe('jigsaw', () => {
  it('starts with the right number of pieces, none placed', () => {
    for (const [id, [c, r]] of Object.entries(SIZES)) {
      const s = started(id as keyof typeof SIZES);
      expect(s.pieces.length).toBe(c * r);
      expect(s.pieces.every((p) => !p.p)).toBe(true);
    }
  });

  it('scatter is deterministic and keeps pieces off the picture frame and inside the board', () => {
    expect(scatter(6, 4, 7)).toEqual(scatter(6, 4, 7));
    const { w, h } = pieceSize(6, 4);
    for (const p of scatter(6, 4, 7)) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + w).toBeLessThanOrEqual(1.0001);
      expect(p.y + h).toBeLessThanOrEqual(1.0001);
    }
  });

  it('snaps a piece dropped near its target, and then locks it', () => {
    let s = started();
    const t = targetOf(0, s.cols, s.rows);
    s = reduce(s, { type: 'drop', i: 0, x: t.x + 0.005, y: t.y - 0.005, now: T0 }, B);
    expect(s.pieces[0]).toEqual({ x: t.x, y: t.y, p: true });
    expect(s.by[B]).toBe(1);
    expect(() => reduce(s, { type: 'drop', i: 0, x: 0.1, y: 0.1, now: T0 }, A)).toThrow();
  });

  it('keeps a piece where it was dropped when it is far from its target', () => {
    let s = started();
    s = reduce(s, { type: 'drop', i: 3, x: 0.05, y: 0.5, now: T0 }, A);
    expect(s.pieces[3]).toEqual({ x: 0.05, y: 0.5, p: false });
    expect(s.by).toEqual({});
  });

  it('clamps drops to the board and rejects bad input', () => {
    let s = started();
    s = reduce(s, { type: 'drop', i: 1, x: -5, y: 9, now: T0 }, A);
    const { w, h } = pieceSize(s.cols, s.rows);
    expect(s.pieces[1].x).toBe(0);
    expect(s.pieces[1].y).toBeCloseTo(1 - h);
    expect(() => reduce(s, { type: 'drop', i: 99, x: 0, y: 0, now: T0 }, A)).toThrow();
    expect(() => reduce(s, { type: 'drop', i: 1, x: NaN, y: 0, now: T0 }, A)).toThrow();
    expect(w).toBeGreaterThan(0);
  });

  it('only players can act, and start works once', () => {
    expect(() => reduce(init([A]), { type: 'start', size: 'easy', seed: 1, now: T0 }, 'zzz')).toThrow();
    expect(() => reduce(started(), { type: 'start', size: 'easy', seed: 1, now: T0 }, A)).toThrow();
    expect(() => reduce(init([A]), { type: 'start', size: 'nope' as any, seed: 1, now: T0 }, A)).toThrow();
  });

  it('finishes when every piece is placed and counts who placed what', () => {
    let s = started();
    s.pieces.forEach((_, i) => {
      const t = targetOf(i, s.cols, s.rows);
      s = reduce(s, { type: 'drop', i, x: t.x, y: t.y, now: T0 + 5000 + i }, i % 2 ? B : A);
    });
    expect(s.phase).toBe('done');
    expect(s.doneAt).toBeGreaterThan(T0);
    expect((s.by[A] ?? 0) + (s.by[B] ?? 0)).toBe(12);
    expect(() => reduce(s, { type: 'drop', i: 0, x: 0, y: 0, now: T0 }, A)).toThrow();
    expect(reduce(s, { type: 'reset' }, A).phase).toBe('setup');
  });

  it('frame fits on the board', () => {
    expect(ASPECT).toBeGreaterThan(1);
    const t = targetOf(11, 4, 3);
    const { w, h } = pieceSize(4, 3);
    expect(t.x + w).toBeLessThanOrEqual(1);
    expect(t.y + h).toBeLessThanOrEqual(1);
  });
});

describe('grab lock', () => {
  const play = () => reduce(init(['a', 'b']), { type: 'start', size: 'easy', seed: 1, now: 0 }, 'a');
  it('only one player can hold a piece', () => {
    let s = play();
    s = reduce(s, { type: 'grab', i: 0, now: 1000 }, 'a');
    expect(s.holds[0]).toEqual({ by: 'a', until: 1000 + HOLD_MS });
    expect(() => reduce(s, { type: 'grab', i: 0, now: 2000 }, 'b')).toThrow();
    expect(() => reduce(s, { type: 'drop', i: 0, x: 0.5, y: 0.5, now: 2000 }, 'b')).toThrow();
    expect(reduce(s, { type: 'grab', i: 1, now: 2000 }, 'b').holds[1].by).toBe('b'); // other pieces are free
  });
  it('the holder can renew, drop (which frees it) or release', () => {
    let s = reduce(play(), { type: 'grab', i: 0, now: 1000 }, 'a');
    s = reduce(s, { type: 'grab', i: 0, now: 5000 }, 'a');
    expect(s.holds[0].until).toBe(5000 + HOLD_MS);
    const dropped = reduce(s, { type: 'drop', i: 0, x: 0.5, y: 0.5, now: 6000 }, 'a');
    expect(dropped.holds[0]).toBeUndefined();
    expect(reduce(dropped, { type: 'grab', i: 0, now: 6001 }, 'b').holds[0].by).toBe('b');
    expect(reduce(s, { type: 'release', i: 0 }, 'a').holds[0]).toBeUndefined();
    expect(() => reduce(s, { type: 'release', i: 0 }, 'b')).toThrow();
  });
  it('a lock that ran out (holder gone) can be taken', () => {
    const s = reduce(play(), { type: 'grab', i: 0, now: 1000 }, 'a');
    expect(reduce(s, { type: 'grab', i: 0, now: 1000 + HOLD_MS + 1 }, 'b').holds[0].by).toBe('b');
  });
  it('snapping into place clears the hold', () => {
    let s = reduce(play(), { type: 'grab', i: 0, now: 1000 }, 'a');
    const t = targetOf(0, s.cols, s.rows);
    s = reduce(s, { type: 'drop', i: 0, x: t.x, y: t.y, now: 2000 }, 'a');
    expect(s.pieces[0].p).toBe(true);
    expect(s.holds[0]).toBeUndefined();
  });
});
