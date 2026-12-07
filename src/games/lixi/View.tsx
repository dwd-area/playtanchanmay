import { useState } from 'react';
import type { GameViewProps } from '../types';
import { fmt } from '../fortune/content';
import { newSeed } from '../fortune/rand';
import { btn, Card, Frame, ghostBtn, inputCls, Tag, useFx } from '../fortune/ui';
import { MAX_ENVELOPES, MIN_ENVELOPES, MIN_TOTAL, type LixiAction, type LixiState } from './logic';

export function LixiView({ state, me, dispatch, names = {} }: GameViewProps<LixiState, LixiAction>) {
  const fx = useFx();
  const online = Object.keys(names).length;
  const [total, setTotal] = useState('500');
  const [count, setCount] = useState(Math.min(MAX_ENVELOPES, Math.max(MIN_ENVELOPES, online || 4)));
  const who = (id: string) => names[id] ?? '?';
  const mine = state.by[me];
  const openedList = Object.entries(state.opened).map(([i, id]) => ({ id, amount: state.envelopes[Number(i)] }));
  const lucky = openedList.length ? openedList.reduce((a, b) => (b.amount > a.amount ? b : a)) : null;
  const small = openedList.length ? openedList.reduce((a, b) => (b.amount < a.amount ? b : a)) : null;
  const left = state.envelopes.length - openedList.length;

  return (
    <Frame>
      {state.phase === 'setup' && (
        <Card>
          <label className="block text-sm">
            {fx.lixi.total}
            <input inputMode="numeric" className={`${inputCls} mt-1 block w-32`} value={total} onChange={(e) => setTotal(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </label>
          <label className="block text-sm">
            {fx.lixi.count}: <b>{count}</b>
            <input type="range" className="block w-full" min={MIN_ENVELOPES} max={MAX_ENVELOPES} value={count} onChange={(e) => setCount(Number(e.target.value))} />
          </label>
          <button className={btn} disabled={Number(total) < MIN_TOTAL} onClick={() => dispatch({ type: 'start', total: Number(total), count, seed: newSeed() })}>
            🧧 {fx.lixi.start}
          </button>
          <p className="text-xs text-muted">{fx.lixi.note}</p>
        </Card>
      )}

      {state.phase !== 'setup' && (
        <Card>
          <p className="text-sm">{state.phase === 'done' ? fx.lixi.done : fmt(fx.lixi.left, { n: left })}</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {state.envelopes.map((amount, i) => {
              const owner = state.opened[i];
              return (
                <button
                  key={i}
                  type="button"
                  disabled={state.phase === 'done' || owner !== undefined || mine !== undefined}
                  onClick={() => dispatch({ type: 'open', idx: i })}
                  className={`flex h-20 flex-col items-center justify-center rounded-theme text-xs ${owner !== undefined ? 'bg-amber-200 text-black' : 'bg-red-600 text-white'}`}
                  aria-label={`${fx.lixi.open} ${i + 1}`}
                >
                  {owner !== undefined ? (
                    <>
                      <b className="text-base">{amount}</b>
                      <span className="max-w-full truncate px-1">{who(owner)}</span>
                    </>
                  ) : (
                    <span className="text-2xl">🧧</span>
                  )}
                </button>
              );
            })}
          </div>
          {mine !== undefined && state.phase === 'open' && <p className="text-sm">{fmt(fx.lixi.mine, { n: state.envelopes[mine] })}</p>}
          {state.phase === 'open' && openedList.length > 0 && (
            <button className={ghostBtn} onClick={() => dispatch({ type: 'finish' })}>
              {fx.lixi.done}
            </button>
          )}
        </Card>
      )}

      {state.phase === 'done' && lucky && small && (
        <Card>
          <p className="text-sm">
            <Tag kind="fun" /> 🍀 {fmt(fx.lixi.luckiest, { name: who(lucky.id), n: lucky.amount })}
          </p>
          <p className="text-sm">{fmt(fx.lixi.smallest, { name: who(small.id), n: small.amount })}</p>
          <button className={ghostBtn} onClick={() => dispatch({ type: 'again' })}>
            {fx.lixi.again}
          </button>
        </Card>
      )}
    </Frame>
  );
}
