import { useState } from 'react';
import type { GameViewProps } from '../types';
import { chineseProfile, compat, westernSign } from '../fortune/astro';
import { fmt } from '../fortune/content';
import { BirthForm, btn, Card, Frame, ghostBtn, inputCls, Tag, useBirth, useFx } from '../fortune/ui';
import type { DuyenAction, DuyenState } from './logic';

const band = (n: number) => (n < 40 ? 0 : n < 60 ? 1 : n < 80 ? 2 : 3);

export function DuyenView({ state, me, dispatch, names = {} }: GameViewProps<DuyenState, DuyenAction>) {
  const fx = useFx();
  const D = fx.duyen;
  const { birth, set } = useBirth();
  const ids = Object.keys(state.profiles);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const who = (id: string) => names[id] ?? '?';
  const joined = !!state.profiles[me];
  const join = () => {
    if (!birth) return;
    const c = chineseProfile(birth.d, birth.m, birth.y);
    dispatch({ type: 'join', profile: { sign: westernSign(birth.m, birth.d), chi: c.chi, napAm: c.napAm } });
  };
  const pair = a && b && a !== b && state.profiles[a] && state.profiles[b] ? compat(state.profiles[a], state.profiles[b]) : null;
  let best: { x: string; y: string; score: number } | null = null;
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const sc = compat(state.profiles[ids[i]], state.profiles[ids[j]]).score;
      if (!best || sc > best.score) best = { x: ids[i], y: ids[j], score: sc };
    }
  const select = (val: string, set: (v: string) => void, label: string) => (
    <label className="text-xs">
      {label}
      <select className={`${inputCls} block`} value={val} onChange={(e) => set(e.target.value)}>
        <option value="" />
        {ids.map((id) => (
          <option key={id} value={id}>
            {who(id)}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <Frame>
      <Card>
        <p className="text-sm">{D.intro}</p>
        <BirthForm value={birth} onSubmit={set} />
        {!birth && <p className="text-xs">{D.needBirth}</p>}
        <div className="flex gap-2">
          <button className={btn} disabled={!birth || joined} onClick={join}>
            {joined ? D.joined : D.join}
          </button>
          {joined && (
            <button className={ghostBtn} onClick={() => dispatch({ type: 'leave' })}>
              ✕
            </button>
          )}
        </div>
      </Card>

      <Card>
        <h3 className="text-sm font-bold">{D.pickTwo}</h3>
        <div className="flex gap-3">
          {select(a, setA, D.a)}
          {select(b, setB, D.b)}
        </div>
        {pair && (
          <div className="space-y-1 text-sm" aria-live="polite">
            <p className="font-display text-xl text-primary">
              <Tag kind="fun" /> {fmt(D.score, { n: pair.score })} — {D.bands[band(pair.score)]}
            </p>
            <p>
              <Tag kind="tradition" /> {D.sign}: {D.signRel[pair.sign]}
            </p>
            <p>
              {D.chi}: {D.chiRel[pair.chi]}
            </p>
            <p>
              {D.element}: {D.elementRel[pair.element]}
            </p>
          </div>
        )}
        {best && (
          <p className="text-sm">
            💞 {D.top}: {who(best.x)} + {who(best.y)} ({best.score}%)
          </p>
        )}
      </Card>
    </Frame>
  );
}
