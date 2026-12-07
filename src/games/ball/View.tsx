import { useEffect, useRef, useState } from 'react';
import type { GameViewProps } from '../types';
import { fmt } from '../fortune/content';
import { newSeed } from '../fortune/rand';
import { btn, Card, Frame, inputCls, useFx } from '../fortune/ui';
import type { BallAction, BallState } from './logic';

const SHAKE_MS = 1500;

export function BallView({ state, dispatch, names = {} }: GameViewProps<BallState, BallAction>) {
  const fx = useFx();
  const [q, setQ] = useState('');
  const last = state.asks[state.asks.length - 1];
  const [shownN, setShownN] = useState(state.count);
  const seen = useRef(state.count);
  useEffect(() => {
    if (state.count === seen.current) return;
    seen.current = state.count;
    const id = window.setTimeout(() => setShownN(state.count), SHAKE_MS);
    return () => window.clearTimeout(id);
  }, [state.count]);

  const shaking = shownN !== state.count;
  const shown = state.asks.find((a) => a.n === shownN);
  const who = (id: string) => names[id] ?? '?';
  const submit = () => {
    if (!q.trim() || shaking) return;
    dispatch({ type: 'ask', q, seed: newSeed() });
    setQ('');
  };

  return (
    <Frame>
      <Card>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input className={`${inputCls} min-w-0 flex-1`} maxLength={120} value={q} placeholder={fx.ball.placeholder} onChange={(e) => setQ(e.target.value)} />
          <button type="submit" className={btn} disabled={!q.trim() || shaking}>
            {fx.ball.ask}
          </button>
        </form>
      </Card>

      <div className="flex flex-col items-center gap-2">
        <div
          className={`flex h-40 w-40 items-center justify-center rounded-full bg-gradient-to-br from-gray-900 to-indigo-950 p-4 text-center text-sm font-bold text-white shadow-theme ${shaking ? 'animate-bounce' : ''}`}
          aria-live="polite"
        >
          {shaking ? fx.ball.shaking : shown ? fx.ball.answers[shown.a] : '🔮'}
        </div>
        {shown && !shaking && (
          <p className="text-sm text-muted">
            {fmt(fx.ball.asked, { by: who(shown.by) })} {shown.q}
          </p>
        )}
      </div>

      {state.asks.length > 1 && last && (
        <Card>
          <h3 className="text-sm font-bold">{fx.ball.history}</h3>
          <ul className="space-y-0.5 text-sm">
            {[...state.asks].reverse().filter((a) => a.n !== shownN && !(shaking && a.n === state.count)).map((a) => (
              <li key={a.n}>
                <b>{who(a.by)}:</b> {a.q} → {fx.ball.answers[a.a]}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </Frame>
  );
}
