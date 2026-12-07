import type { GameViewProps } from '../types';
import { SIGN_ELEMENT, SIGN_MODALITY, SIGN_PLANET, westernSign } from '../fortune/astro';
import { BirthForm, btn, Card, Frame, Tag, useBirth, useFx } from '../fortune/ui';
import type { ZodiacAction, ZodiacState } from './logic';

export function ZodiacView({ state, me, dispatch, names = {} }: GameViewProps<ZodiacState, ZodiacAction>) {
  const fx = useFx();
  const Z = fx.zodiac;
  const { birth, set } = useBirth();
  const sign = birth ? westernSign(birth.m, birth.d) : null;
  const near = birth && sign !== null ? (birth.d <= 2 || birth.d >= 20) && [20, 21, 22, 23, 1, 2].includes(birth.d) : false;
  const groups = Z.signs.map((s, i) => ({ s, i, who: Object.entries(state.signs).filter(([, v]) => v === i).map(([id]) => names[id] ?? '?') })).filter((g) => g.who.length);

  return (
    <Frame>
      <Card>
        <h2 className="font-display text-lg">{Z.pick}</h2>
        <BirthForm value={birth} onSubmit={set} />
      </Card>

      {sign !== null && (
        <Card>
          <h2 className="font-display text-xl">{Z.signs[sign].name}</h2>
          <p className="text-sm">{Z.signs[sign].dates}</p>
          <p className="text-sm">
            <Tag kind="tradition" /> {Z.element}: {Z.elements[SIGN_ELEMENT[sign]]} · {Z.modality}: {Z.modalities[SIGN_MODALITY[sign]]} · {Z.ruler}: {Z.planets[SIGN_PLANET[sign]]}
          </p>
          <p className="text-sm">
            {Z.traits}: {Z.signs[sign].traits}
          </p>
          {near && <p className="text-xs text-muted">{Z.cusp}</p>}
          <button className={btn} disabled={state.signs[me] === sign} onClick={() => dispatch({ type: 'share', sign })}>
            {state.signs[me] === sign ? fx.shared : fx.share}
          </button>
        </Card>
      )}

      <Card>
        <h3 className="text-sm font-bold">{Z.sky}</h3>
        {groups.length === 0 ? (
          <p className="text-sm text-muted">{fx.nobody}</p>
        ) : (
          <ul className="text-sm">
            {groups.map((g) => (
              <li key={g.i}>
                <b>{Z.signs[g.i].name}</b>: {g.who.join(', ')}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Frame>
  );
}
