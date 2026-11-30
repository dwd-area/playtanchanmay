import { useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n';
import type { Chan } from '../useGame';

const W = 800;
const H = 500;
export const PEN_COLORS = ['#1f2937', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'];
const ERASER = '#ffffff';
const SIZES = [4, 10, 22];
const SEND_EVERY_MS = 80;

type Pt = [number, number]; // normalized 0..1
interface Stroke {
  c: string;
  w: number;
  pts: Pt[];
}
interface SegMsg {
  k: string; // stroke key
  c: string;
  w: number;
  pts: Pt[];
}

interface Props {
  chan?: Chan;
  canDraw: boolean;
  /** The canvas clears whenever this changes (a new drawing starts). */
  turnId: number;
}

/**
 * Whiteboard. Strokes travel as small batches of normalized points over the room channel (about 80 ms apart),
 * never through the game state. Late joiners ask the drawer for the strokes so far ('draw:sync').
 */
export function DrawCanvas({ chan, canDraw, turnId }: Props) {
  const { t } = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]); // kept by whoever draws, to answer sync requests
  const last = useRef(new Map<string, Pt>()); // last point per remote stroke
  const mine = useRef<{ key: string; stroke: Stroke; pending: Pt[]; timer: number | null } | null>(null);
  const counter = useRef(0);
  const [color, setColor] = useState(PEN_COLORS[0]);
  const [size, setSize] = useState(1);
  const toolRef = useRef({ color, w: SIZES[size] });
  toolRef.current = { color, w: SIZES[size] };

  const ctx = () => ref.current?.getContext('2d') ?? null;

  function line(c: string, w: number, from: Pt | null, to: Pt) {
    const g = ctx();
    if (!g) return;
    g.strokeStyle = c;
    g.fillStyle = c;
    g.lineWidth = w;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (!from) {
      g.beginPath();
      g.arc(to[0] * W, to[1] * H, w / 2, 0, Math.PI * 2);
      g.fill();
    } else {
      g.beginPath();
      g.moveTo(from[0] * W, from[1] * H);
      g.lineTo(to[0] * W, to[1] * H);
      g.stroke();
    }
  }

  function clearLocal() {
    const g = ctx();
    if (g) {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, H);
    }
    strokes.current = [];
    last.current.clear();
  }

  function drawStroke(s: Stroke) {
    s.pts.forEach((p, i) => line(s.c, s.w, i ? s.pts[i - 1] : null, p));
  }

  // New drawing: wipe. Viewers also ask the drawer for what has been drawn so far.
  useEffect(() => {
    clearLocal();
    if (!canDraw) chan?.send('draw:sync', null);
  }, [turnId]);

  useEffect(() => {
    if (!chan) return;
    const offs = [
      chan.on('draw:seg', (m: SegMsg, from: string) => {
        const key = `${from}:${m.k}`;
        let prev = last.current.get(key) ?? null;
        for (const p of m.pts) {
          line(m.c, m.w, prev, p);
          prev = p;
        }
        last.current.set(key, prev!);
      }),
      chan.on('draw:clear', () => clearLocal()),
      chan.on('draw:sync', () => {
        if (canDraw && strokes.current.length) chan.send('draw:full', strokes.current);
      }),
      chan.on('draw:full', (all: Stroke[]) => {
        if (canDraw || !Array.isArray(all)) return;
        clearLocal();
        all.forEach(drawStroke);
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [chan, canDraw]);

  const point = (e: React.PointerEvent): Pt => {
    const r = ref.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    return [Math.round(clamp((e.clientX - r.left) / r.width) * 1000) / 1000, Math.round(clamp((e.clientY - r.top) / r.height) * 1000) / 1000];
  };

  function flush() {
    const m = mine.current;
    if (!m) return;
    if (m.timer) window.clearTimeout(m.timer);
    m.timer = null;
    if (m.pending.length) {
      chan?.send('draw:seg', { k: m.key, c: m.stroke.c, w: m.stroke.w, pts: m.pending } satisfies SegMsg);
      m.pending = [];
    }
  }

  function add(p: Pt) {
    const m = mine.current!;
    line(m.stroke.c, m.stroke.w, m.stroke.pts[m.stroke.pts.length - 1] ?? null, p);
    m.stroke.pts.push(p);
    m.pending.push(p);
    if (!m.timer) m.timer = window.setTimeout(flush, SEND_EVERY_MS);
  }

  function down(e: React.PointerEvent) {
    if (!canDraw) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const stroke: Stroke = { c: toolRef.current.color, w: toolRef.current.w, pts: [] };
    strokes.current.push(stroke);
    mine.current = { key: String(++counter.current), stroke, pending: [], timer: null };
    add(point(e));
  }
  const move = (e: React.PointerEvent) => mine.current && add(point(e));
  function up() {
    flush();
    mine.current = null;
  }

  return (
    <div>
      <canvas
        ref={ref}
        width={W}
        height={H}
        className={`aspect-[8/5] w-full rounded-theme border-theme border-primary-soft bg-white ${canDraw ? 'cursor-crosshair' : ''}`}
        style={{ touchAction: 'none' }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      {canDraw && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {PEN_COLORS.map((c, i) => (
            <button
              key={c}
              aria-label={`${t('games.draw.color')} ${i + 1}`}
              aria-pressed={color === c}
              className={`h-7 w-7 rounded-full border-2 ${color === c ? 'border-text' : 'border-transparent'}`}
              style={{ background: c }}
              onClick={() => setColor(c)}
            />
          ))}
          <button
            className={`rounded-theme border-theme px-2 py-1 text-sm ${color === ERASER ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
            aria-pressed={color === ERASER}
            onClick={() => setColor(ERASER)}
          >
            {t('games.draw.eraser')}
          </button>
          {SIZES.map((s, i) => (
            <button
              key={s}
              aria-label={t('games.draw.size')}
              aria-pressed={size === i}
              className={`flex h-8 w-8 items-center justify-center rounded-theme border-theme ${size === i ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
              onClick={() => setSize(i)}
            >
              <span className="rounded-full bg-text" style={{ width: 4 + i * 4, height: 4 + i * 4 }} />
            </button>
          ))}
          <button
            className="rounded-theme border-theme border-primary-soft px-2 py-1 text-sm"
            onClick={() => {
              clearLocal();
              chan?.send('draw:clear', null);
            }}
          >
            {t('games.draw.clear')}
          </button>
        </div>
      )}
    </div>
  );
}
