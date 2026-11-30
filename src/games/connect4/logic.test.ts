import { describe, expect, it } from 'vitest';
import { COLS, ROWS, init, reduce, type C4Action, type C4State } from './logic';

const A = 'a';
const B = 'b';
const play = (s: C4State, col: number) => reduce(s, { type: 'drop', col } as C4Action, s.players[s.turn]);

describe('connect4', () => {
  it('drops discs to the bottom and alternates turns', () => {
    let s = init([A, B]);
    s = play(s, 3);
    expect(s.board[5 * COLS + 3]).toBe(0);
    s = play(s, 3);
    expect(s.board[4 * COLS + 3]).toBe(1);
    expect(s.turn).toBe(0);
  });

  it('rejects moves out of turn, bad columns and full columns', () => {
    const s = init([A, B]);
    expect(() => reduce(s, { type: 'drop', col: 0 }, B)).toThrow();
    expect(() => reduce(s, { type: 'drop', col: 7 }, A)).toThrow();
    expect(() => reduce(s, { type: 'drop', col: 1.5 }, A)).toThrow();
    let f = s;
    for (let i = 0; i < 6; i++) f = play(f, 0);
    expect(() => play(f, 0)).toThrow();
  });

  it('detects a horizontal win', () => {
    let s = init([A, B]);
    for (const col of [0, 0, 1, 1, 2, 2, 3]) s = play(s, col);
    expect(s.winner).toBe(A);
    expect(s.line.length).toBe(4);
    expect(() => play(s, 4)).toThrow();
  });

  it('detects a vertical win', () => {
    let s = init([A, B]);
    for (const col of [0, 1, 0, 1, 0, 1, 0]) s = play(s, col);
    expect(s.winner).toBe(A);
  });

  it('detects both diagonals', () => {
    // Rising diagonal for A: columns 0..3 with heights 1,2,3,4.
    let s = init([A, B]);
    for (const col of [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]) s = play(s, col);
    expect(s.winner).toBe(A);
    // Falling diagonal for A (mirror).
    let m = init([A, B]);
    for (const col of [3, 2, 2, 1, 1, 0, 1, 0, 0, 6, 0]) m = play(m, col);
    expect(m.winner).toBe(A);
  });

  it('declares a draw on a full board with no line', () => {
    // Pattern seat(r, c) = ((c >> 1) + r) % 2 has no four in a row in any direction.
    const board = Array.from({ length: COLS * ROWS }, (_, i) => (((i % COLS >> 1) + Math.floor(i / COLS)) % 2) as 0 | 1);
    const almost: C4State = { ...init([A, B]), board: board.map((d, i) => (i === 0 ? null : d)), turn: 0 };
    const s = reduce(almost, { type: 'drop', col: 0 }, A);
    expect(s.winner).toBe('draw');
    expect(s.line).toEqual([]);
  });

  it('reset starts a fresh game with the same seats', () => {
    let s = play(init([A, B]), 0);
    s = reduce(s, { type: 'reset' }, A);
    expect(s.board.every((c) => c === null)).toBe(true);
    expect(s.players).toEqual([A, B]);
  });
});
