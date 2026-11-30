export const COLS = 7;
export const ROWS = 6;

/** Flat board, index = row * COLS + col, row 0 is the top. Values are seat numbers (0 or 1). */
export type Disc = 0 | 1 | null;

export interface C4State {
  board: Disc[];
  players: [string, string];
  turn: 0 | 1;
  winner: string | 'draw' | null;
  /** Indexes of the four winning cells, for highlighting. */
  line: number[];
}

export type C4Action = { type: 'drop'; col: number } | { type: 'reset' };

export const init = (players: string[]): C4State => ({
  board: Array<Disc>(COLS * ROWS).fill(null),
  players: [players[0], players[1]],
  turn: 0,
  winner: null,
  line: [],
});

const DIRS: [number, number][] = [[0, 1], [1, 0], [1, 1], [1, -1]];

export function findLine(board: Disc[], index: number): number[] {
  const seat = board[index];
  if (seat === null) return [];
  const r0 = Math.floor(index / COLS);
  const c0 = index % COLS;
  for (const [dr, dc] of DIRS) {
    const cells = [index];
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === seat) {
        cells.push(r * COLS + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (cells.length >= 4) return cells;
  }
  return [];
}

export function reduce(s: C4State, a: C4Action, pid: string): C4State {
  if (a.type === 'reset') return init(s.players);
  if (s.winner) throw new Error('game over');
  if (s.players[s.turn] !== pid) throw new Error('not your turn');
  if (!Number.isInteger(a.col) || a.col < 0 || a.col >= COLS) throw new Error('bad column');

  let row = -1;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (s.board[r * COLS + a.col] === null) {
      row = r;
      break;
    }
  }
  if (row < 0) throw new Error('column full');

  const board = [...s.board];
  const index = row * COLS + a.col;
  board[index] = s.turn;
  const line = findLine(board, index);
  const winner = line.length ? pid : board.every((c) => c !== null) ? 'draw' : null;
  return { ...s, board, turn: s.turn === 0 ? 1 : 0, winner, line };
}
