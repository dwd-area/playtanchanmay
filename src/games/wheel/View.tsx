import { useEffect, useRef, useState } from 'react';
import type { GameViewProps } from '../types';
import { fmt } from '../fortune/content';
import { newSeed } from '../fortune/rand';
import { btn, Card, Frame, ghostBtn, inputCls, useFx } from '../fortune/ui';
import type { WheelAction, WheelState } from './logic';

const centre = (i: number, total: number) => ((i + 0.5) * 360) / total;
const point = (deg: number, r: number) => [100 + r * Math.sin((deg * Math.PI) / 180), 100 - r * Math.cos((deg * Math.PI) / 180)] as const;
const SPIN_MS = 4000;

export function WheelView({ state, dispatch, names = {} }: GameViewProps<WheelState, WheelAction>) {
  const fx = useFx();
  const n = state.options.length;
  const joined = state.options.join('\n');
  const [draft, setDraft] = useState(joined);
  useEffect(() => setDraft(joined), [joined]);

  const last = state.spins[state.spins.length - 1];
  const [rot, setRot] = useState(() => (last && n >= 2 ? 360 - centre(last.idx, n) : 0));
  const [shownN, setShownN] = useState(state.count); // the spin whose result is already on screen
  const seen = useRef(state.count);
  useEffect(() => {
    if (state.count === seen.current) return;
    seen.current = state.count;
    if (!last || n < 2) {
      setShownN(state.count);
      return;
    }
    setRot((r) => (Math.floor(r / 360) + 5) * 360 + (360 - centre(last.idx, n)));
    const id = window.setTimeout(() => setShownN(state.count), SPIN_MS + 200);
    return () => window.clearTimeout(id);
  }, [state.count]);

  const spinning = shownN !== state.count;
  const result = state.spins.find((s) => s.n === shownN);
  const who = (id: string) => names[id] ?? '?';
  const apply = (list: string[]) => dispatch({ type: 'set', options: list });

  return (
    <Frame>
      <Card>
        <div className="flex flex-wrap gap-2">
          {fx.wheel.presets.map((p) => (
            <button key={p.name} className={ghostBtn} onClick={() => apply(p.options)}>
              {p.name}
            </button>
          ))}
          <button className={ghostBtn} onClick={() => apply(Object.values(names))}>
            {fx.wheel.useNames}
          </button>
        </div>
        <label className="block text-sm">
          {fx.wheel.options}
          <textarea
            className={`${inputCls} mt-1 block w-full`}
            rows={4}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => draft !== joined && apply(draft.split('\n'))}
          />
        </label>
      </Card>

      <div className="flex flex-col items-center gap-2">
        {n >= 2 ? (
          <div className="relative w-full max-w-xs">
            <svg viewBox="0 0 200 200" className="w-full" role="img" aria-label={fx.wheel.spin}>
              <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '100px 100px', transition: `transform ${SPIN_MS}ms cubic-bezier(0.17, 0.67, 0.2, 1)` }}>
                {state.options.map((o, i) => {
                  const a0 = (i * 360) / n;
                  const a1 = ((i + 1) * 360) / n;
                  const [x0, y0] = point(a0, 98);
                  const [x1, y1] = point(a1, 98);
                  return (
                    <g key={i}>
                      <path d={`M100 100 L${x0} ${y0} A98 98 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1} Z`} fill={`hsl(${(i * 360) / n} 70% 52%)`} stroke="#fff" strokeWidth="1" />
                      <text x="100" y="40" transform={`rotate(${(a0 + a1) / 2} 100 100)`} textAnchor="middle" fontSize={n > 8 ? 7 : 9} fill="#fff" fontWeight="bold">
                        {o.length > 12 ? `${o.slice(0, 11)}…` : o}
                      </text>
                    </g>
                  );
                })}
              </g>
              <polygon points="92,0 108,0 100,18" fill="currentColor" />
            </svg>
          </div>
        ) : (
          <p className="text-sm text-muted">{fx.wheel.need}</p>
        )}
        <button className={btn} disabled={n < 2 || spinning} onClick={() => dispatch({ type: 'spin', seed: newSeed() })}>
          {spinning ? fx.wheel.spinning : fx.wheel.spin}
        </button>
        {result && !spinning && (
          <b className="font-display text-lg text-primary" aria-live="polite">
            🎯 {fmt(fx.wheel.winner, { by: who(result.by), name: result.name })}
          </b>
        )}
      </div>

      {state.spins.length > 1 && (
        <Card>
          <h3 className="text-sm font-bold">{fx.wheel.history}</h3>
          <ul className="text-sm">
            {[...state.spins].reverse().slice(1).map((s) => (
              <li key={s.n}>{fmt(fx.wheel.winner, { by: who(s.by), name: s.name })}</li>
            ))}
          </ul>
        </Card>
      )}
    </Frame>
  );
}
