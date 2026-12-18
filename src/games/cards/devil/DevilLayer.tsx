import { useEffect, useState } from 'react';
import { AvatarFace } from '@/features/hangout/AvatarFace';
import { useT } from '@/i18n';
import { CardFace } from '../CardFace';
import { cardLabel } from '../cards';
import { FINE, type DevilCheat } from '../devil';
import type { CAction, CState } from '../shed';
import { AngelButler, DevilYou, LittleDevil, MysteryCard, Puff } from './Art';

interface Props {
  state: CState;
  me: string;
  names: Record<string, string>;
  avatars?: Record<string, string>;
  dispatch: (a: CAction) => void;
}

const pick = <T,>(list: T[], n: number): T | undefined => (list.length ? list[Math.abs(n) % list.length] : undefined);
const ghost = 'rounded-theme border-theme border-primary-soft px-3 py-2';

/**
 * Everything the secret devil and the butler add to a Sâm lốc table.
 * While playing: the butler cheers, and "little you" slips an offer to the player it is meant for (nobody else sees it).
 * After the game: the butler's trial.
 */
export function DevilLayer({ state, me, names, avatars, dispatch }: Props) {
  const { t, tList } = useT();
  const nameOf = (id: string) => names[id] ?? '?';
  const d = state.devil;

  // After accepting, show what the devil really gave, until the player's next move.
  const mine = d?.cheats.filter((c) => c.by === me) ?? [];
  const [seen, setSeen] = useState(mine.length);
  const [reveal, setReveal] = useState<DevilCheat | null>(null);
  useEffect(() => {
    if (mine.length > seen) setReveal(mine[mine.length - 1]);
    setSeen(mine.length);
  }, [mine.length]);
  useEffect(() => setReveal(null), [state.turnNo]);

  if (!d || state.variant !== 'samloc' || !state.players.includes(me)) return null;

  // ── After the game: the butler's trial ──
  const trial = state.result?.trial;
  if ((state.phase === 'result' || state.phase === 'end') && trial) {
    const gotAway = mine.length > 0 && !trial.caught.some((c) => c.by === me);
    return (
      <section className="dv-pop space-y-2 rounded-theme border-theme border-primary-soft bg-surface-2 p-3" aria-label={t('games.cards.devil.trialTitle')}>
        <div className="flex items-center gap-3">
          <AngelButler size={56} className="dv-drum shrink-0" />
          <b className="font-display text-primary">{t('games.cards.devil.trialTitle')}</b>
        </div>
        {trial.caught.length === 0 ? (
          <p className="text-sm">{pick(tList('games.cards.devil.trialNone'), state.games)}</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {trial.caught.map((c) => (
              <li key={c.by}>
                {c.swaps.map((s, i) => (
                  <span key={i} className="block">
                    {t('games.cards.devil.trialCaught', { name: nameOf(c.by), out: cardLabel(s.out), get: cardLabel(s.get), fine: FINE })}
                    {s.trap ? ` ${t('games.cards.devil.trialTrap')}` : ''}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        )}
        {trial.saints.length > 0 && <p className="text-sm">{t('games.cards.devil.trialSaints', { names: trial.saints.map(nameOf).join(', ') })}</p>}
        {gotAway && (
          <p className="flex items-center gap-2 text-sm font-semibold text-red-600">
            <LittleDevil size={32} className="dv-giggle" /> {t('games.cards.devil.gotAway')}
          </p>
        )}
      </section>
    );
  }

  if (state.phase !== 'play' && state.phase !== 'declare') return null;

  const offer = d.offer && d.offer.to === me && state.phase === 'play' ? d.offer : null;
  const cheer = pick(tList('games.cards.devil.cheers'), state.games * 7 + (d.plays >> 2));

  return (
    <div className="space-y-2">
      {/* The butler cheers the table on (and, in secret, keeps watch). */}
      <div className="flex items-center gap-2 text-sm">
        <AngelButler size={36} className="shrink-0" />
        <span className="relative rounded-theme bg-surface-2 px-3 py-1 italic">{state.phase === 'declare' ? t('games.cards.devil.dealing') : cheer}</span>
      </div>

      {offer && (
        <section className="dv-pop dv-contract space-y-2 rounded-theme p-3" aria-label={t('games.cards.devil.offerTitle')}>
          <div className="flex items-start gap-3">
            <DevilYou size={60}>
              {avatars?.[me] ? <AvatarFace avatar={avatars[me]} compact={false} /> : <LittleDevil size={44} />}
            </DevilYou>
            <div className="min-w-0 flex-1 space-y-1">
              <b className="block font-display">{t('games.cards.devil.offerTitle')}</b>
              <p className="text-sm italic">{pick(tList('games.cards.devil.offerLines'), d.made)}</p>
            </div>
            <AngelButler size={44} className="dv-shake shrink-0 opacity-90" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <CardFace card={offer.out} small />
            <span aria-hidden="true">➜</span>
            <MysteryCard small />
            <span className="min-w-0 flex-1">{t('games.cards.devil.contract', { card: cardLabel(offer.out) })}</span>
          </div>
          <p className="dv-fineprint">{t('games.cards.devil.fineprint', { fine: FINE })}</p>
          <div className="flex gap-2">
            <button className="rounded-theme bg-red-700 px-4 py-2 text-white" onClick={() => dispatch({ type: 'devil', accept: true })}>
              😈 {t('games.cards.devil.sign')}
            </button>
            <button className={`${ghost} bg-white/60`} onClick={() => dispatch({ type: 'devil', accept: false })}>
              😇 {t('games.cards.devil.refuse')}
            </button>
          </div>
        </section>
      )}

      {reveal && !offer && (
        <section className="dv-pop relative flex items-center gap-3 rounded-theme border-theme border-red-300 bg-surface-2 p-3" aria-live="polite">
          <Puff />
          <LittleDevil size={44} className="dv-giggle shrink-0" />
          <div className="min-w-0 flex-1 text-sm">
            <b>{t('games.cards.devil.youGot', { card: cardLabel(reveal.get) })}</b>
            <p className="italic">{pick(tList(reveal.trap ? 'games.cards.devil.gotTrap' : 'games.cards.devil.gotGood'), d.made + state.turnNo)}</p>
          </div>
          <CardFace card={reveal.get} small />
        </section>
      )}
    </div>
  );
}
