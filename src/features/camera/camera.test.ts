import { describe, expect, it } from 'vitest';
import { FILTERS, IDENTITY, applyMatrix, compose, contrast, getFilter, saturation } from './filters';
import { faceAnchors, type Pt } from './face';
import { MAX_STICKERS, addSticker, hitSticker, moveSticker, removeSticker, resizeSticker, rotateSticker, stampText } from './stickers';

const px = (r: number, g: number, b: number) => new Uint8ClampedArray([r, g, b, 255]);

describe('colour filters', () => {
  it('identity leaves pixels alone, alpha untouched', () => {
    const d = px(10, 120, 250);
    applyMatrix(d, IDENTITY);
    expect([...d]).toEqual([10, 120, 250, 255]);
  });
  it('black and white makes grey pixels (r = g = b)', () => {
    const d = px(200, 40, 90);
    applyMatrix(d, getFilter('bw').matrix!);
    expect(d[0]).toBe(d[1]);
    expect(d[1]).toBe(d[2]);
  });
  it('values are clamped to 0..255 and every filter has a matrix, a pixel size or a mirror', () => {
    const d = px(255, 255, 255);
    applyMatrix(d, getFilter('neon').matrix!);
    expect(Math.max(...d)).toBeLessThanOrEqual(255);
    for (const f of FILTERS) if (f.id !== 'none') expect(f.matrix || f.pixel || f.mirrorHalf).toBeTruthy();
    expect(getFilter('does-not-exist').id).toBe('none');
  });
  it('compose applies the first matrix, then the second', () => {
    const lift: number[] = [...IDENTITY];
    lift[4] = 10; // +10 red
    const both = compose(lift, contrast(2));
    const a = px(100, 100, 100);
    applyMatrix(a, both);
    const b = px(100, 100, 100);
    applyMatrix(b, lift);
    applyMatrix(b, contrast(2));
    expect(a[0]).toBe(b[0]);
    expect(a[1]).toBe(b[1]);
  });
  it('full desaturation keeps the brightness of grey', () => {
    const d = px(128, 128, 128);
    applyMatrix(d, saturation(0));
    expect(d[0]).toBeGreaterThanOrEqual(127);
    expect(d[0]).toBeLessThanOrEqual(129);
  });
});

describe('stickers', () => {
  it('adds up to the limit, moves, resizes within bounds, rotates, removes', () => {
    let l = addSticker([], '😂', 1);
    expect(l).toHaveLength(1);
    l = moveSticker(l, 1, 2, -1);
    expect([l[0].x, l[0].y]).toEqual([1, 0]);
    for (let i = 0; i < 50; i++) l = resizeSticker(l, 1, 2);
    expect(l[0].size).toBeLessThanOrEqual(0.6);
    for (let i = 0; i < 50; i++) l = resizeSticker(l, 1, 0.5);
    expect(l[0].size).toBeGreaterThanOrEqual(0.06);
    expect(rotateSticker(l, 1, 0.5)[0].rot).toBeCloseTo(0.5);
    expect(removeSticker(l, 1)).toEqual([]);
    let many = [] as ReturnType<typeof addSticker>;
    for (let i = 0; i < 30; i++) many = addSticker(many, '⭐', i);
    expect(many).toHaveLength(MAX_STICKERS);
  });
  it('hit test picks the topmost sticker under the point', () => {
    let l = addSticker([], 'a', 1);
    l = addSticker(l, 'b', 2); // both at the centre, 2 is on top
    expect(hitSticker(l, 0.5, 0.5, 400, 300)?.uid).toBe(2);
    expect(hitSticker(l, 0.95, 0.95, 400, 300)).toBeNull();
  });
  it('date stamp is dd/mm/yyyy', () => {
    expect(stampText(new Date(2026, 11, 7))).toBe('07/12/2026');
  });
});

describe('face anchors', () => {
  const mesh = (over: Record<number, Pt>): Pt[] => {
    const lm: Pt[] = Array.from({ length: 468 }, () => ({ x: 0.5, y: 0.5 }));
    for (const [i, p] of Object.entries(over)) lm[Number(i)] = p;
    return lm;
  };
  const upright = mesh({
    33: { x: 0.4, y: 0.4 }, 133: { x: 0.46, y: 0.4 }, 362: { x: 0.54, y: 0.4 }, 263: { x: 0.6, y: 0.4 },
    1: { x: 0.5, y: 0.5 }, 13: { x: 0.5, y: 0.6 }, 14: { x: 0.5, y: 0.62 }, 10: { x: 0.5, y: 0.25 }, 152: { x: 0.5, y: 0.75 },
    234: { x: 0.35, y: 0.5 }, 454: { x: 0.65, y: 0.5 },
  });
  it('returns null without a full mesh', () => {
    expect(faceAnchors([], 1, false)).toBeNull();
  });
  it('upright face: no tilt, width from the cheeks, mouth nearly closed', () => {
    const a = faceAnchors(upright, 1, false)!;
    expect(a.angle).toBeCloseTo(0);
    expect(a.width).toBeCloseTo(0.3);
    expect(a.mouthOpen).toBeLessThan(0.3);
    expect(a.leftEye.x).toBeLessThan(a.rightEye.x);
  });
  it('mirroring flips x but keeps the face upright', () => {
    const a = faceAnchors(upright, 1, true)!;
    expect(a.angle).toBeCloseTo(0);
    expect(a.nose.x).toBeCloseTo(0.5);
    expect(a.leftEye.x).toBeLessThan(a.rightEye.x);
  });
  it('a tilted head gives a non-zero angle, and a wider picture rescales distances', () => {
    const tilted = upright.slice();
    tilted[263] = { x: 0.6, y: 0.46 };
    tilted[362] = { x: 0.54, y: 0.43 };
    expect(Math.abs(faceAnchors(tilted, 1, false)!.angle)).toBeGreaterThan(0.1);
    expect(faceAnchors(upright, 2, false)!.width).toBeCloseTo(0.3);
  });
});
