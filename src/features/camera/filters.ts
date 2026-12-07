/** A colour matrix like SVG feColorMatrix: rows R, G, B, A; columns R, G, B, A, offset (offset in 0..255). */
export type Matrix = readonly number[];

export const IDENTITY: Matrix = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0];

/** Works the same on every browser (canvas ctx.filter is missing in some Safari versions). */
export function applyMatrix(d: Uint8ClampedArray, m: Matrix): void {
  const [a, b, c, , e, f, g, h, , i, j, k, l, , n] = m;
  for (let p = 0; p < d.length; p += 4) {
    const r = d[p];
    const gg = d[p + 1];
    const bb = d[p + 2];
    d[p] = a * r + b * gg + c * bb + e;
    d[p + 1] = f * r + g * gg + h * bb + i;
    d[p + 2] = j * r + k * gg + l * bb + n;
  }
}

/** Matrix product: apply `first`, then `second`. */
export function compose(first: Matrix, second: Matrix): Matrix {
  const out: number[] = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v += second[row * 5 + k] * first[k * 5 + col];
      if (col === 4) v += second[row * 5 + 4];
      out.push(v);
    }
  }
  return out;
}

export const saturation = (s: number): Matrix => {
  const lr = 0.2126;
  const lg = 0.7152;
  const lb = 0.0722;
  return [lr * (1 - s) + s, lg * (1 - s), lb * (1 - s), 0, 0, lr * (1 - s), lg * (1 - s) + s, lb * (1 - s), 0, 0, lr * (1 - s), lg * (1 - s), lb * (1 - s) + s, 0, 0, 0, 0, 0, 1, 0];
};
export const contrast = (c: number): Matrix => {
  const o = 128 * (1 - c);
  return [c, 0, 0, 0, o, 0, c, 0, 0, o, 0, 0, c, 0, o, 0, 0, 0, 1, 0];
};
export const SEPIA: Matrix = [0.393, 0.769, 0.189, 0, 0, 0.349, 0.686, 0.168, 0, 0, 0.272, 0.534, 0.131, 0, 0, 0, 0, 0, 1, 0];
const mix = (a: Matrix, b: Matrix, t: number): Matrix => a.map((v, i) => v * (1 - t) + b[i] * t);

export interface FilterDef {
  id: string;
  matrix?: Matrix;
  /** Size of the big "pixels" as a fraction of the picture width (pixelate effect). */
  pixel?: number;
  /** Mirror the left half onto the right (kaleidoscope-lite). */
  mirrorHalf?: boolean;
}

export const FILTERS: readonly FilterDef[] = [
  { id: 'none' },
  { id: 'vivid', matrix: compose(saturation(1.5), contrast(1.08)) },
  { id: 'warm', matrix: [1.1, 0, 0, 0, 12, 0, 1.02, 0, 0, 4, 0, 0, 0.88, 0, 0, 0, 0, 0, 1, 0] },
  { id: 'cool', matrix: [0.88, 0, 0, 0, 0, 0, 1.0, 0, 0, 4, 0, 0, 1.15, 0, 10, 0, 0, 0, 1, 0] },
  { id: 'vintage', matrix: compose(mix(IDENTITY, SEPIA, 0.65), [0.9, 0, 0, 0, 22, 0, 0.9, 0, 0, 18, 0, 0, 0.85, 0, 16, 0, 0, 0, 1, 0]) },
  { id: 'bw', matrix: compose(saturation(0), contrast(1.2)) },
  { id: 'neon', matrix: compose(saturation(2.4), contrast(1.25)) },
  { id: 'dream', matrix: compose(saturation(1.3), [1.05, 0, 0, 0, 22, 0, 1.0, 0, 0, 12, 0, 0, 1.1, 0, 28, 0, 0, 0, 1, 0]) },
  { id: 'pixel', pixel: 0.02 },
  { id: 'mirror', mirrorHalf: true },
];
export const getFilter = (id: string): FilterDef => FILTERS.find((f) => f.id === id) ?? FILTERS[0];
