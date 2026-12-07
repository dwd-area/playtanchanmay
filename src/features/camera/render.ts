import { applyMatrix, type FilterDef } from './filters';
import type { FaceAnchors, FaceFilterId } from './face';
import { stampText, type FrameId, type Sticker } from './stickers';

export interface RenderOpts {
  filter: FilterDef;
  faceFx: FaceFilterId | null;
  faces: FaceAnchors[];
  stickers: Sticker[];
  frame: FrameId;
  /** Selfie mirror. */
  mirror: boolean;
  date: Date;
  /** A ring is drawn around this sticker (live preview only, never in the saved picture). */
  selected?: number | null;
}

let scratch: HTMLCanvasElement | null = null;
const scratchCanvas = (w: number, h: number) => {
  scratch ??= document.createElement('canvas');
  scratch.width = Math.max(1, Math.round(w));
  scratch.height = Math.max(1, Math.round(h));
  return scratch;
};

/** Draws one finished picture (video frame + filter + face effect + stickers + frame) onto `ctx`, whose canvas size is the output size. */
export function renderFrame(ctx: CanvasRenderingContext2D, source: CanvasImageSource, o: RenderOpts): void {
  const { width: w, height: h } = ctx.canvas;
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  if (o.mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, w, h);
  ctx.restore();

  if (o.filter.pixel) {
    const block = Math.max(2, Math.round(w * o.filter.pixel));
    const sw = Math.ceil(w / block);
    const sh = Math.ceil(h / block);
    const s = scratchCanvas(sw, sh);
    s.getContext('2d')!.drawImage(ctx.canvas, 0, 0, w, h, 0, 0, sw, sh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(s, 0, 0, sw, sh, 0, 0, sw * block, sh * block);
    ctx.imageSmoothingEnabled = true;
  }
  if (o.filter.mirrorHalf) {
    const s = scratchCanvas(w, h);
    s.getContext('2d')!.drawImage(ctx.canvas, 0, 0);
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(s, 0, 0, w / 2, h, 0, 0, w / 2, h);
    ctx.restore();
  }
  if (o.filter.matrix) {
    const img = ctx.getImageData(0, 0, w, h);
    applyMatrix(img.data, o.filter.matrix);
    ctx.putImageData(img, 0, 0);
  }

  if (o.faceFx) for (const f of o.faces) drawFaceFx(ctx, o.faceFx, f, w, h);

  for (const s of o.stickers) {
    ctx.save();
    ctx.translate(s.x * w, s.y * h);
    ctx.rotate(s.rot);
    ctx.font = `${s.size * w}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.emoji, 0, 0);
    if (o.selected === s.uid) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, w * 0.006);
      ctx.setLineDash([w * 0.02, w * 0.015]);
      ctx.beginPath();
      ctx.arc(0, 0, (s.size * w) / 1.6, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawFrame(ctx, o.frame, o.date, w, h);
}

const emoji = (ctx: CanvasRenderingContext2D, ch: string, size: number) => {
  ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch, 0, 0);
};

const ellipse = (ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, fill: string) => {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, Math.PI * 2);
  ctx.fill();
};

/** Draws in the face's own coordinates: origin at `p`, rotated with the head, `u` = face width in pixels. */
function local(ctx: CanvasRenderingContext2D, f: FaceAnchors, p: { x: number; y: number }, w: number, h: number, draw: (u: number) => void) {
  ctx.save();
  ctx.translate(p.x * w, p.y * h);
  ctx.rotate(f.angle);
  draw(f.width * w);
  ctx.restore();
}

function drawFaceFx(ctx: CanvasRenderingContext2D, id: FaceFilterId, f: FaceAnchors, w: number, h: number) {
  const eyeMid = { x: (f.leftEye.x + f.rightEye.x) / 2, y: (f.leftEye.y + f.rightEye.y) / 2 };
  switch (id) {
    case 'dog':
      local(ctx, f, f.forehead, w, h, (u) => {
        for (const s of [-1, 1]) {
          ellipse(ctx, s * 0.34 * u, -0.12 * u, 0.15 * u, 0.26 * u, s * 0.35, '#8b5a2b');
          ellipse(ctx, s * 0.34 * u, -0.1 * u, 0.08 * u, 0.17 * u, s * 0.35, '#e8b4b8');
        }
      });
      local(ctx, f, f.nose, w, h, (u) => ellipse(ctx, 0, 0, 0.09 * u, 0.06 * u, 0, '#222222'));
      if (f.mouthOpen > 0.3) local(ctx, f, f.mouth, w, h, (u) => ellipse(ctx, 0, 0.09 * u, 0.08 * u, 0.11 * u * f.mouthOpen + 0.04 * u, 0, '#f06a8a'));
      break;
    case 'crown':
      local(ctx, f, f.forehead, w, h, (u) => {
        ctx.translate(0, -0.28 * u);
        emoji(ctx, '👑', 0.8 * u);
      });
      break;
    case 'shades':
      local(ctx, f, eyeMid, w, h, (u) => emoji(ctx, '🕶️', 0.95 * u));
      break;
    case 'clown':
      local(ctx, f, f.forehead, w, h, (u) => {
        for (const s of [-1, 1]) ellipse(ctx, s * 0.42 * u, 0.02 * u, 0.2 * u, 0.2 * u, 0, '#ff8c1a');
      });
      local(ctx, f, f.nose, w, h, (u) => ellipse(ctx, 0, 0, 0.1 * u, 0.1 * u, 0, '#e5252a'));
      break;
    case 'hearts':
      for (const e of [f.leftEye, f.rightEye]) local(ctx, f, e, w, h, (u) => emoji(ctx, '❤️', 0.3 * u));
      break;
  }
}

function drawFrame(ctx: CanvasRenderingContext2D, frame: FrameId, date: Date, w: number, h: number) {
  ctx.save();
  switch (frame) {
    case 'polaroid': {
      const side = w * 0.05;
      const bottom = w * 0.18;
      ctx.fillStyle = '#fafafa';
      ctx.fillRect(0, 0, w, side);
      ctx.fillRect(0, 0, side, h);
      ctx.fillRect(w - side, 0, side, h);
      ctx.fillRect(0, h - bottom, w, bottom);
      ctx.fillStyle = '#333333';
      ctx.font = `italic ${w * 0.06}px "Comic Sans MS","Segoe Print",cursive`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stampText(date), w / 2, h - bottom / 2);
      break;
    }
    case 'party': {
      const g = ctx.createLinearGradient(0, 0, w, h);
      ['#ff4d6d', '#ffb703', '#52b788', '#4cc9f0', '#b5179e'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
      const t = w * 0.05;
      ctx.strokeStyle = g;
      ctx.lineWidth = t;
      ctx.setLineDash([t, t * 0.7]);
      ctx.strokeRect(t / 2, t / 2, w - t, h - t);
      break;
    }
    case 'film': {
      const bar = h * 0.09;
      ctx.fillStyle = '#111111';
      ctx.fillRect(0, 0, w, bar);
      ctx.fillRect(0, h - bar, w, bar);
      ctx.fillStyle = '#f2f2f2';
      const hole = bar * 0.4;
      for (let x = hole; x < w; x += hole * 2.2) {
        ctx.fillRect(x, bar * 0.3, hole, hole);
        ctx.fillRect(x, h - bar * 0.3 - hole, hole, hole);
      }
      break;
    }
    case 'stamp': {
      ctx.font = `bold ${w * 0.055}px "Courier New",monospace`;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(255,120,0,0.8)';
      ctx.shadowBlur = w * 0.01;
      ctx.fillStyle = '#ff9d2e';
      ctx.fillText(stampText(date), w - w * 0.04, h - h * 0.03);
      break;
    }
    default:
      break;
  }
  ctx.restore();
}
