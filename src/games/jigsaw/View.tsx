import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '@/i18n';
import type { GameViewProps } from '../types';
import { makeArt } from './art';
import { FRAME, HOLD_MS, pieceSize, SIZES, type JigsawAction, type JigsawState, type SizeId } from './logic';

type Drag = { i: number; x: number; y: number };
const SEND_EVERY_MS = 70;
const STALE_MS = 1500;

const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function JigsawView({ state, me, dispatch, chan, names = {} }: GameViewProps<JigsawState, JigsawAction>) {
  const { t } = useT();
  const board = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<SizeId>('easy');
  const [preview, setPreview] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const grab = useRef({ dx: 0, dy: 0 });
  const lastSent = useRef(0);
  const [remote, setRemote] = useState<Record<number, Drag & { at: number }>>({});
  const [now, setNow] = useState(() => Date.now());

  const isPlayer = state.players.includes(me);
  const art = useMemo(() => (state.seed ? makeArt(state.seed) : ''), [state.seed]);
  const { w, h } = state.cols ? pieceSize(state.cols, state.rows) : { w: 0, h: 0 };
  const nameOf = (id: string) => names[id] ?? '?';

  useEffect(() => {
    if (state.phase !== 'play') return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state.phase]);

  // Other people's drags arrive as small position updates; a new game state clears them.
  useEffect(() => chan?.on('jig:drag', (m: Drag, from: string) => from !== me && setRemote((r) => ({ ...r, [m.i]: { ...m, at: Date.now() } }))), [chan, me]);
  useEffect(() => setRemote({}), [state.pieces]);

  const frac = (e: React.PointerEvent) => {
    const r = board.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  function down(e: React.PointerEvent, i: number) {
    if (!isPlayer || state.phase !== 'play' || state.pieces[i].p) return;
    const h = state.holds[i];
    if (h && h.by !== me && h.until > Date.now()) return; // someone else is holding it
    e.currentTarget.setPointerCapture(e.pointerId);
    dispatch({ type: 'grab', i, now: Date.now() });
    const p = frac(e);
    grab.current = { dx: p.x - state.pieces[i].x, dy: p.y - state.pieces[i].y };
    setDrag({ i, x: state.pieces[i].x, y: state.pieces[i].y });
  }

  // Lost the grab race (the host gave the piece to someone else first): let go.
  useEffect(() => {
    if (!drag) return;
    const h = state.holds[drag.i];
    if (h && h.by !== me && h.until > Date.now()) setDrag(null);
  }, [state.holds]);

  // Keep the lock alive while dragging for a long time.
  const dragging = drag?.i;
  useEffect(() => {
    if (dragging === undefined) return;
    const id = window.setInterval(() => dispatch({ type: 'grab', i: dragging, now: Date.now() }), HOLD_MS / 2);
    return () => window.clearInterval(id);
  }, [dragging]);

  function move(e: React.PointerEvent) {
    if (!drag) return;
    const p = frac(e);
    const next = {
      i: drag.i,
      x: Math.min(1 - w, Math.max(0, p.x - grab.current.dx)),
      y: Math.min(1 - h, Math.max(0, p.y - grab.current.dy)),
    };
    setDrag(next);
    const t0 = Date.now();
    if (t0 - lastSent.current > SEND_EVERY_MS) {
      lastSent.current = t0;
      chan?.send('jig:drag', { i: next.i, x: Math.round(next.x * 1000) / 1000, y: Math.round(next.y * 1000) / 1000 });
    }
  }

  function up() {
    if (!drag) return;
    dispatch({ type: 'drop', i: drag.i, x: drag.x, y: drag.y, now: Date.now() });
    setDrag(null);
  }

  if (state.phase === 'setup') {
    return (
      <div className="mx-auto max-w-md space-y-3 text-center">
        <p className="text-muted">{t('games.jigsaw.hint')}</p>
        <div className="flex flex-wrap justify-center gap-2" role="radiogroup">
          {(Object.keys(SIZES) as SizeId[]).map((id) => (
            <button
              key={id}
              role="radio"
              aria-checked={size === id}
              className={`rounded-theme border-theme px-3 py-2 ${size === id ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
              onClick={() => setSize(id)}
            >
              {t(`games.jigsaw.${id}` as 'games.jigsaw.easy', { n: SIZES[id][0] * SIZES[id][1] })}
            </button>
          ))}
        </div>
        {isPlayer && (
          <button
            className="rounded-theme bg-primary px-4 py-2 text-white"
            onClick={() => dispatch({ type: 'start', size, seed: Math.floor(Math.random() * 2 ** 31), now: Date.now() })}
          >
            {t('games.jigsaw.start')}
          </button>
        )}
      </div>
    );
  }

  const placed = state.pieces.filter((p) => p.p).length;
  const elapsed = (state.phase === 'done' ? state.doneAt : now) - state.startedAt;
  const ranking = [...state.players].sort((a, b) => (state.by[b] ?? 0) - (state.by[a] ?? 0));

  const bgFor = (i: number): React.CSSProperties => {
    const c = i % state.cols;
    const r = Math.floor(i / state.cols);
    return {
      backgroundImage: `url(${art})`,
      backgroundSize: `${state.cols * 100}% ${state.rows * 100}%`,
      backgroundPosition: `${state.cols > 1 ? (c / (state.cols - 1)) * 100 : 0}% ${state.rows > 1 ? (r / (state.rows - 1)) * 100 : 0}%`,
    };
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{t('games.jigsaw.progress', { done: placed, total: state.pieces.length })}</span>
        <span className="tabular-nums">{t('games.jigsaw.time', { t: fmt(elapsed) })}</span>
        <button className="rounded-theme border-theme border-primary-soft px-2 py-1" aria-pressed={preview} onClick={() => setPreview(!preview)}>
          {t('games.jigsaw.preview')}
        </button>
      </div>

      <div ref={board} className="relative aspect-[16/10] w-full select-none overflow-hidden rounded-theme bg-surface-2" style={{ touchAction: 'none' }}>
        <div
          className="absolute rounded-theme border-2 border-dashed border-primary-soft"
          style={{ left: `${FRAME.x * 100}%`, top: `${FRAME.y * 100}%`, width: `${FRAME.w * 100}%`, height: `${FRAME.h * 100}%` }}
        >
          {preview && <div className="h-full w-full opacity-40" style={{ backgroundImage: `url(${art})`, backgroundSize: '100% 100%' }} />}
        </div>

        {state.pieces.map((p, i) => {
          const isDragging = drag?.i === i;
          const hold = state.holds[i];
          const heldBy = hold && hold.by !== me && hold.until > now ? hold.by : null;
          const r = remote[i] && Date.now() - remote[i].at < STALE_MS ? remote[i] : null;
          const pos = isDragging ? drag! : r ?? p;
          return (
            <div
              key={i}
              onPointerDown={(e) => down(e, i)}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              className={`absolute ${p.p ? '' : 'border border-black/30 shadow-theme'} ${isPlayer && !p.p && state.phase === 'play' ? 'cursor-grab' : ''} ${isDragging ? 'cursor-grabbing' : ''} ${heldBy ? 'cursor-not-allowed ring-2 ring-accent' : ''}`}
              style={{
                left: `${pos.x * 100}%`,
                top: `${pos.y * 100}%`,
                width: `${w * 100}%`,
                height: `${h * 100}%`,
                zIndex: isDragging ? 30 : r ? 20 : p.p ? 1 : 10,
                pointerEvents: p.p ? 'none' : 'auto',
                ...bgFor(i),
              }}
            >
              {heldBy && <span className="pointer-events-none absolute left-0 top-0 max-w-full truncate rounded-br bg-accent px-1 text-[10px] text-white">{nameOf(heldBy)}</span>}
            </div>
          );
        })}
      </div>

      {state.phase === 'done' && (
        <div className="space-y-2 rounded-theme bg-surface-2 p-3">
          <b className="font-display text-primary">{t('games.jigsaw.done', { t: fmt(elapsed) })}</b>
          <ul className="text-sm">
            {ranking.map((id) => (
              <li key={id}>
                {nameOf(id)}: {t('games.jigsaw.placedBy', { n: state.by[id] ?? 0 })}
              </li>
            ))}
          </ul>
          {isPlayer && (
            <button className="rounded-theme bg-primary px-4 py-2 text-white" onClick={() => dispatch({ type: 'reset' })}>
              {t('games.common.playAgain')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
