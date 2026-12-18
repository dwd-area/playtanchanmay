import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SettingsBar } from '@/components/common/SettingsBar';
import { AvatarFace } from '@/features/hangout/AvatarFace';
import { CardFace } from '@/games/cards/CardFace';
import { rng, sortCards } from '@/games/cards/cards';
import { makeOffer, makePeek, type DevilOffer } from '@/games/cards/devil';
import { AngelButler, DevilYou, LittleDevil, MysteryCard, Puff } from '@/games/cards/devil/Art';
import { DevilLayer } from '@/games/cards/devil/DevilLayer';
import { initState, reduceState, type CAction, type CState } from '@/games/cards/shed';
import { useT } from '@/i18n';

// UI-only preview of the secret devil in Sâm lốc, no server needed. The buttons jump to a scene; signing and declining use the real game rules.
// Developer page: texts here are English only on purpose.
const PLAYERS = ['p1', 'p2', 'p3'];
const NAMES: Record<string, string> = { p1: 'You', p2: 'Mạnh', p3: 'Ánh' };
const AVATARS: Record<string, string> = { p1: 'member:dduc', p2: 'member:manh', p3: 'member:anhs' };

type Scene = 'swap' | 'trap' | 'peek' | 'caught' | 'gotaway';
const SCENES: { id: Scene; label: string }[] = [
  { id: 'swap', label: 'Swap offer' },
  { id: 'trap', label: 'Swap offer (a trap)' },
  { id: 'peek', label: 'Peek offer' },
  { id: 'caught', label: 'Trial: you are caught' },
  { id: 'gotaway', label: 'Trial: you got away' },
];

function build(scene: Scene): CState {
  let s = initState('samloc', PLAYERS, { games: 3 });
  s = reduceState(s, { type: 'deal', seed: 42, now: 0 }, 'p1');
  for (const p of PLAYERS) s = reduceState(s, { type: 'declare', sam: false, now: 0 }, p);
  s = { ...s, turn: 'p1' };
  const d = s.devil!;
  const mine = s.hands.p1;
  const pool = [...d.stock];

  if (scene === 'swap' || scene === 'trap' || scene === 'peek') {
    let offer: DevilOffer | null = null;
    for (let seed = 1; seed < 800 && !offer; seed++) {
      if (scene === 'peek') {
        const p = makePeek(s.hands, 'p1', rng(seed));
        if (p) offer = { kind: 'peek', to: 'p1', trap: false, ...p };
      } else {
        const o = makeOffer(mine, pool, rng(seed));
        if (o && o.trap === (scene === 'trap')) offer = { kind: 'swap', to: 'p1', ...o };
      }
    }
    return { ...s, devil: { ...d, plays: 4, made: 3, offered: ['p1'], offer } };
  }

  // Trial scenes: a finished game with a verdict.
  const swap = { kind: 'swap' as const, out: mine[0], get: d.stock[0], trap: scene === 'caught' };
  const peek = { kind: 'peek' as const, of: 'p2', cards: sortCards(s.hands.p2.slice(0, 2)) };
  const caught = scene === 'caught' ? [{ by: 'p1', acts: [swap, peek] }] : [{ by: 'p2', acts: [{ ...swap, trap: false }] }];
  const trial = { caught, saints: ['p3'], fines: Object.fromEntries(caught.map((c) => [c.by, 5])) };
  const delta = scene === 'caught' ? { p1: -8, p2: 6, p3: 2 } : { p1: 5, p2: -8, p3: 3 };
  return {
    ...s,
    phase: 'result',
    result: { kind: 'normal', order: scene === 'caught' ? ['p2', 'p3', 'p1'] : ['p1', 'p3', 'p2'], winner: scene === 'caught' ? 'p2' : 'p1', delta, trial },
    devil: { ...d, cheats: scene === 'caught' ? [{ by: 'p1', ...swap }, { by: 'p1', ...peek }] : [{ by: 'p1', ...swap, trap: false }, { by: 'p2', ...swap, trap: false }], offered: ['p1', 'p2', 'p3'], halos: { p3: 1 } },
  };
}

export default function DemoDevil() {
  const { t } = useT();
  const [scene, setScene] = useState<Scene>('swap');
  const [state, setState] = useState<CState>(() => build('swap'));
  useEffect(() => setState(build(scene)), [scene]);
  // Signing or declining runs the real rules; anything else is ignored here.
  const dispatch = (a: CAction) =>
    setState((s) => {
      try {
        return reduceState(s, a, 'p1');
      } catch {
        return s;
      }
    });

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm underline" to="/demo">← {t('room.backToRoom')}</Link>
        <h2 className="font-display text-primary">Sâm lốc devil (demo)</h2>
        <SettingsBar />
      </div>

      <section className="rounded-theme bg-surface p-4">
        <h3 className="mb-3 font-display text-sm text-primary">The cast</h3>
        <div className="flex flex-wrap items-end gap-6">
          <figure className="text-center text-xs"><LittleDevil size={96} className="dv-giggle" /><figcaption>Little you</figcaption></figure>
          <figure className="text-center text-xs">
            <DevilYou size={72}><AvatarFace avatar="member:dduc" compact={false} /></DevilYou>
            <figcaption>…wearing your face</figcaption>
          </figure>
          <figure className="text-center text-xs"><AngelButler size={96} className="dv-shake" /><figcaption>The butler</figcaption></figure>
          <figure className="text-center text-xs"><MysteryCard /><figcaption>Lucky card?</figcaption></figure>
          <figure className="relative h-16 w-16 text-center text-xs"><Puff /><figcaption className="absolute -bottom-4 left-0 right-0">Smoke</figcaption></figure>
        </div>
      </section>

      <section className="space-y-3 rounded-theme bg-surface p-4">
        <div className="flex flex-wrap gap-2">
          {SCENES.map((x) => (
            <button key={x.id} className={`rounded-theme border-theme px-3 py-1 text-sm ${scene === x.id ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`} onClick={() => (scene === x.id ? setState(build(x.id)) : setScene(x.id))}>
              {x.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">Press a scene again to reset it. Signing and declining work for real.</p>
        <DevilLayer state={state} me="p1" names={NAMES} avatars={AVATARS} dispatch={dispatch} />
        <div>
          <p className="mb-1 text-xs text-muted">Your hand</p>
          <div className="flex flex-wrap gap-1">{sortCards(state.hands.p1).map((c) => <CardFace key={c} card={c} small />)}</div>
        </div>
      </section>
    </div>
  );
}
