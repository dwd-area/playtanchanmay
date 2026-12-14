import { COLORS } from '@/features/hangout/avatars';

export const OUT = 256;
export type Effect = 'none' | 'chibi';

export interface Crop {
  /** 1 = the photo just covers the square; larger zooms in. */
  zoom: number;
  /** Offset of the photo's centre from the square's centre, as a fraction of the square (-0.5..0.5 is enough). */
  ox: number;
  oy: number;
}

export const clampCrop = (c: Crop, src: { w: number; h: number }): Crop => {
  const zoom = Math.min(4, Math.max(1, c.zoom));
  // How far the photo may move before an empty edge shows inside the square.
  const base = Math.max(1 / src.w, 1 / src.h); // square side = 1 unit at zoom 1
  const dw = (src.w * base * zoom - 1) / 2;
  const dh = (src.h * base * zoom - 1) / 2;
  return { zoom, ox: Math.min(dw, Math.max(-dw, c.ox)), oy: Math.min(dh, Math.max(-dh, c.oy)) };
};

/** Draws the chosen part of the photo into a square canvas of side `size`. */
export function drawCrop(ctx: CanvasRenderingContext2D, img: CanvasImageSource, src: { w: number; h: number }, crop: Crop, size: number) {
  const c = clampCrop(crop, src);
  const scale = Math.max(size / src.w, size / src.h) * c.zoom;
  const w = src.w * scale;
  const h = src.h * scale;
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(img, size / 2 + c.ox * size - w / 2, size / 2 + c.oy * size - h / 2, w, h);
}

/**
 * The finished avatar on a transparent 256 px canvas.
 * none  - the cropped photo as a circle.
 * chibi - a big round head on a tiny body in the player's colour.
 */
export function renderAvatar(square: HTMLCanvasElement, effect: Effect, colorIdx: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = out.height = OUT;
  const ctx = out.getContext('2d')!;
  const color = COLORS[colorIdx % COLORS.length];
  const head = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(square, cx - r, cy - r, r * 2, r * 2);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  };
  if (effect === 'none') {
    head(OUT / 2, OUT / 2, OUT / 2 - 6);
    return out;
  }
  // Body first so the big head overlaps it.
  ctx.fillStyle = color;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(88, 186, 80, 56, 22);
  ctx.fill();
  ctx.stroke();
  for (const x of [96, 138]) {
    ctx.beginPath();
    ctx.roundRect(x, 232, 24, 18, 8);
    ctx.fill();
    ctx.stroke();
  }
  for (const x of [66, 168]) {
    ctx.beginPath();
    ctx.ellipse(x + 11, 212, 12, 18, x < 128 ? 0.4 : -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  head(OUT / 2, 108, 100);
  return out;
}

export function toBlob(c: HTMLCanvasElement): Promise<{ blob: Blob; ext: 'webp' | 'png' }> {
  return new Promise((resolve, reject) => {
    c.toBlob(
      (webp) => {
        if (webp && webp.type === 'image/webp') return resolve({ blob: webp, ext: 'webp' });
        c.toBlob((png) => (png ? resolve({ blob: png, ext: 'png' }) : reject(new Error('encode'))), 'image/png');
      },
      'image/webp',
      0.85
    );
  });
}
