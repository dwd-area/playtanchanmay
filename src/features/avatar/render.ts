export const OUT = 256;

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

/** The finished avatar: the picture as a circle with a white ring, on a transparent 256 px canvas. */
export function renderAvatar(square: CanvasImageSource): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = out.height = OUT;
  const ctx = out.getContext('2d')!;
  const r = OUT / 2 - 6;
  ctx.save();
  ctx.beginPath();
  ctx.arc(OUT / 2, OUT / 2, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(square, OUT / 2 - r, OUT / 2 - r, r * 2, r * 2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(OUT / 2, OUT / 2, r, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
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
