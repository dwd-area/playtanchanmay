export interface Sticker {
  /** Unique id on this picture. */
  uid: number;
  emoji: string;
  /** Centre, as a fraction of the picture (0..1). */
  x: number;
  y: number;
  /** Size as a fraction of the picture width. */
  size: number;
  /** Radians. */
  rot: number;
}

export const STICKER_EMOJI = ['😂', '😎', '🥳', '❤️', '🔥', '✨', '🌈', '⭐', '🎉', '💖', '🐱', '🐶', '🍕', '🎂', '👑', '💯'] as const;
export const MAX_STICKERS = 12;
export const MIN_SIZE = 0.06;
export const MAX_SIZE = 0.6;

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function addSticker(list: Sticker[], emoji: string, uid: number): Sticker[] {
  if (list.length >= MAX_STICKERS) return list;
  return [...list, { uid, emoji, x: 0.5, y: 0.5, size: 0.2, rot: 0 }];
}

/** Which sticker is under the point (px, py are fractions of the picture; w/h its size in pixels)? Topmost wins. */
export function hitSticker(list: Sticker[], px: number, py: number, w: number, h: number): Sticker | null {
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    const dx = (px - s.x) * w;
    const dy = (py - s.y) * h;
    if (Math.hypot(dx, dy) <= (s.size * w) / 2) return s;
  }
  return null;
}

export const moveSticker = (list: Sticker[], uid: number, x: number, y: number): Sticker[] =>
  list.map((s) => (s.uid === uid ? { ...s, x: clamp(x, 0, 1), y: clamp(y, 0, 1) } : s));
export const resizeSticker = (list: Sticker[], uid: number, factor: number): Sticker[] =>
  list.map((s) => (s.uid === uid ? { ...s, size: clamp(s.size * factor, MIN_SIZE, MAX_SIZE) } : s));
export const rotateSticker = (list: Sticker[], uid: number, delta: number): Sticker[] => list.map((s) => (s.uid === uid ? { ...s, rot: s.rot + delta } : s));
export const removeSticker = (list: Sticker[], uid: number): Sticker[] => list.filter((s) => s.uid !== uid);

/** Frames drawn around the picture. */
export const FRAMES = ['none', 'polaroid', 'party', 'film', 'stamp'] as const;
export type FrameId = (typeof FRAMES)[number];

/** "07/12/2026" for the date-stamp frame. */
export const stampText = (d: Date) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
