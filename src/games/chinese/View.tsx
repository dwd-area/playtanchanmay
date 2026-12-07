import type { GameViewProps } from '../types';
import { CAN, CHI, NAP_AM, chineseProfile } from '../fortune/astro';
import { fmt } from '../fortune/content';
import { BirthForm, btn, Card, Frame, Tag, useBirth, useFx } from '../fortune/ui';
import type { ChineseAction, ChineseState } from './logic';

export function ChineseView({ state, me, dispatch, names = {} }: GameViewProps<ChineseState, ChineseAction>) {
  const fx = useFx();
  const C = fx.chinese;
  const { birth, set } = useBirth();
  const p = birth ? chineseProfile(birth.d, birth.m, birth.y) : null;
  const groups = C.animals.map((a, i) => ({ a, i, who: Object.entries(state.shared).filter(([, v]) => v.chi === i).map(([id]) => names[id] ?? '?') })).filter((g) => g.who.length);
  const isShared = p && state.shared[me]?.chi === p.chi && state.shared[me]?.napAm === p.napAm;

  return (
    <Frame>
      <Card>
        <h2 className="font-display text-lg">{C.pick}</h2>
        <BirthForm value={birth} onSubmit={set} />
      </Card>

      {p && (
        <Card>
          <h2 className="font-display text-xl">
            {CAN[p.can]} {CHI[p.chi]} — {C.animals[p.chi].name}
          </h2>
          <p className="text-sm">
            <Tag kind="tradition" /> {fmt(C.born, { year: p.lunarYear, can: CAN[p.can], chi: CHI[p.chi] })}
          </p>
          <p className="text-sm">
            {C.nap}: <b>{NAP_AM[p.napAm][0]}</b>
          </p>
          <p className="text-sm">
            {C.element}: {C.elements[p.element]}
          </p>
          <p className="text-sm">
            {C.traits}: {C.animals[p.chi].traits}
          </p>
          <p className="text-xs text-muted">{C.lunarNote}</p>
          <button className={btn} disabled={!!isShared} onClick={() => dispatch({ type: 'share', chi: p.chi, napAm: p.napAm })}>
            {isShared ? fx.shared : fx.share}
          </button>
        </Card>
      )}

      <Card>
        <h3 className="text-sm font-bold">{C.sky}</h3>
        {groups.length === 0 ? (
          <p className="text-sm text-muted">{fx.nobody}</p>
        ) : (
          <ul className="text-sm">
            {groups.map((g) => (
              <li key={g.i}>
                <b>
                  {CHI[g.i]} ({g.a.name})
                </b>
                : {g.who.join(', ')}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Frame>
  );
}
