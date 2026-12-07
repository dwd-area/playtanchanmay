import { useState } from 'react';
import type { GameViewProps } from '../types';
import { fmt } from '../fortune/content';
import { newSeed } from '../fortune/rand';
import { btn, Card, Frame, ghostBtn, Tag, useFx } from '../fortune/ui';
import { MAX_STRAWS, MIN_STRAWS, type StrawAction, type StrawState } from './logic';

export function StrawView({ state, me, dispatch, names = {} }: GameViewProps<StrawState, StrawAction>) {
  const fx = useFx();
  const online = Object.keys(names).length;
  const [n, setN] = useState(Math.min(MAX_STRAWS, Math.max(MIN_STRAWS, online || 4)));
  const who = (id: string) => names[id] ?? '?';
  const done = state.phase === 'result';
  const loserId = done ? state.picks[state.loser] : undefined;
  const mine = state.by[me];

  return (
    <Frame>
      {state.phase === 'setup' && (
        <Card>
          <label className="block text-sm">
            {fx.straw.count}: <b>{n}</b>
            <input type="range" className="block w-full" min={MIN_STRAWS} max={MAX_STRAWS} value={n} onChange={(e) => setN(Number(e.target.value))} />
          </label>
          <button className={btn} onClick={() => dispatch({ type: 'start', n, seed: newSeed() })}>
            {fx.straw.start}
          </button>
        </Card>
      )}

      {state.phase !== 'setup' && (
        <Card>
          <p className="text-sm">{done ? '' : fmt(fx.straw.waiting, { n: Object.keys(state.picks).length, total: state.n })}</p>
          <div className="flex items-end justify-center gap-2" style={{ minHeight: '7rem' }}>
            {Array.from({ length: state.n }, (_, i) => {
              const taker = state.picks[i];
              const short = done && i === state.loser;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={done || taker !== undefined || mine !== undefined}
                  onClick={() => dispatch({ type: 'draw', idx: i })}
                  className="flex flex-col items-center gap-1 text-xs disabled:cursor-default"
                  aria-label={`${fx.straw.pick} ${i + 1}`}
                >
                  <span
                    className={`block w-3 rounded-full ${taker !== undefined ? 'bg-primary/40' : 'bg-amber-500'} ${short ? 'bg-red-500' : ''}`}
                    style={{ height: short ? '2.5rem' : '5.5rem' }}
                  />
                  <span className="max-w-[4rem] truncate">{taker !== undefined ? who(taker) : i + 1}</span>
                </button>
              );
            })}
          </div>
          {mine !== undefined && !done && <p className="text-sm">{fmt(fx.straw.youDrew, { n: mine + 1 })}</p>}
        </Card>
      )}

      {done && loserId !== undefined && (
        <Card>
          <b className="font-display text-primary" aria-live="polite">
            🌾 {fmt(fx.straw.result, { name: who(loserId) })}
          </b>
          <p className="text-sm">
            {fx.straw.forfeit} <Tag kind="fun" />: {fx.straw.forfeits[state.forfeit % fx.straw.forfeits.length]}
          </p>
          <button className={ghostBtn} onClick={() => dispatch({ type: 'again' })}>
            {fx.straw.again}
          </button>
        </Card>
      )}
      {state.phase === 'draw' && (
        <button className="text-xs underline" onClick={() => dispatch({ type: 'again' })}>
          {fx.straw.again}
        </button>
      )}
    </Frame>
  );
}
