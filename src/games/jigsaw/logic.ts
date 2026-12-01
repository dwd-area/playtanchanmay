// Cooperative jigsaw. All positions are fractions of the board container (x: width, y: height).
export const ASPECT = 1.6; // board width / height
export const FRAME = { x: 0.2, y: 0.18, w: 0.6, h: (0.6 * ASPECT) / 1.5 }; // where the finished picture goes (picture aspect 3:2)
export const SIZES = { easy: [4, 3], medium: [6, 4], hard: [8, 5] } as const;
export type SizeId = keyof typeof SIZES;
/** A grabbed piece is reserved for its holder this long; the holder renews while dragging, so a holder who vanished frees it. */
export const HOLD_MS = 8000;

export interface JPiece {
  x: number;
  y: number;
  /** Locked in the right place. */
  p: boolean;
}

export interface JigsawState {
  players: string[];
  phase: 'setup' | 'play' | 'done';
  cols: number;
  rows: number;
  seed: number;
  pieces: JPiece[];
  /** Pieces currently held by a player (grab lock): only the holder can drop them until the lock expires. */
  holds: Record<number, { by: string; until: number }>;
  /** Pieces each player snapped into place. */
  by: Record<string, number>;
  startedAt: number;
  doneAt: number;
}

export type JigsawAction =
  | { type: 'start'; size: SizeId; seed: number; now: number }
  | { type: 'grab'; i: number; now: number }
  | { type: 'release'; i: number }
  | { type: 'drop'; i: number; x: number; y: number; now: number }
  | { type: 'reset' };

export const init = (players: string[]): JigsawState => ({
  players,
  phase: 'setup',
  cols: 0,
  rows: 0,
  seed: 0,
  pieces: [],
  holds: {},
  by: {},
  startedAt: 0,
  doneAt: 0,
});

export const pieceSize = (cols: number, rows: number) => ({ w: FRAME.w / cols, h: FRAME.h / rows });
export const targetOf = (i: number, cols: number, rows: number) => {
  const { w, h } = pieceSize(cols, rows);
  return { x: FRAME.x + (i % cols) * w, y: FRAME.y + Math.floor(i / cols) * h };
};

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Scatter pieces in the two side bands, away from the picture frame. Deterministic for a seed. */
export function scatter(cols: number, rows: number, seed: number): JPiece[] {
  const rnd = mulberry32(seed);
  const { w, h } = pieceSize(cols, rows);
  return Array.from({ length: cols * rows }, () => {
    const left = rnd() < 0.5;
    const band = FRAME.x - w; // free width beside the frame
    const x = left ? rnd() * Math.max(0, band) : FRAME.x + FRAME.w + rnd() * Math.max(0, band);
    return { x, y: rnd() * (1 - h), p: false };
  });
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function reduce(s: JigsawState, a: JigsawAction, pid: string): JigsawState {
  if (a.type === 'reset') return init(s.players);
  if (!s.players.includes(pid)) throw new Error('not a player');

  if (a.type === 'start') {
    if (s.phase !== 'setup') throw new Error('already started');
    const size = SIZES[a.size];
    if (!size) throw new Error('bad size');
    const [cols, rows] = size;
    const seed = a.seed >>> 0;
    return { ...s, phase: 'play', cols, rows, seed, pieces: scatter(cols, rows, seed), by: {}, holds: {}, startedAt: a.now, doneAt: 0 };
  }

  if (s.phase !== 'play') throw new Error('not playing');
  const piece = s.pieces[a.i];
  if (!piece || piece.p) throw new Error('cannot move');
  const hold = s.holds[a.i];

  if (a.type === 'release') {
    if (hold?.by !== pid) throw new Error('not yours');
    const { [a.i]: _gone, ...rest } = s.holds;
    return { ...s, holds: rest };
  }
  // Someone else holds it (and the lock has not run out): hands off.
  const heldByOther = (now: number) => !!hold && hold.by !== pid && hold.until > now;
  if (a.type === 'grab') {
    if (heldByOther(a.now)) throw new Error('held');
    return { ...s, holds: { ...s.holds, [a.i]: { by: pid, until: a.now + HOLD_MS } } };
  }

  // drop
  if (heldByOther(a.now)) throw new Error('held');
  if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) throw new Error('bad position');
  const { w, h } = pieceSize(s.cols, s.rows);
  const x = clamp(a.x, 0, 1 - w);
  const y = clamp(a.y, 0, 1 - h);
  const t = targetOf(a.i, s.cols, s.rows);
  const near = Math.hypot(x - t.x, (y - t.y) / ASPECT) < 0.4 * w;

  const pieces = s.pieces.map((p, i) => (i === a.i ? (near ? { x: t.x, y: t.y, p: true } : { x, y, p: false }) : p));
  const { [a.i]: _released, ...holds } = s.holds;
  if (!near) return { ...s, pieces, holds };
  const by = { ...s.by, [pid]: (s.by[pid] ?? 0) + 1 };
  const done = pieces.every((p) => p.p);
  return { ...s, pieces, holds, by, phase: done ? 'done' : 'play', doneAt: done ? a.now : 0 };
}
