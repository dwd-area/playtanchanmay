import { useEffect, useMemo, useState } from 'react';
import { useT } from '@/i18n';
import type { GameViewProps } from '../types';
import { CardFace } from '../cards/CardFace';
import { pot, isLast, maxRaiseTo, minRaiseTo, suggest, toCall, type Hint, type PAction, type PState } from './logic';

const btn = 'rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50';
const ghost = 'rounded-theme border-theme border-primary-soft px-3 py-2 disabled:opacity-50';
const seed = () => Math.floor(Math.random() * 2 ** 32);

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

const Back = ({ small }: { small?: boolean }) => (
  <span aria-hidden className={`inline-flex shrink-0 rounded-md border border-black/30 bg-primary shadow ${small ? 'h-12 w-8' : 'h-[4.5rem] w-12'}`} />
);

export function PokerView({ state, me, dispatch, names = {} }: GameViewProps<PState, PAction>) {
  const { t, tDyn } = useT();
  const nameOf = (id: string) => names[id] ?? '?';
  const label = (id: string) => `${nameOf(id)}${id === me ? ` ${t('room.you')}` : ''}`;
  const seated = state.seated.includes(me) && !state.out.includes(me);
  const isPlayer = state.players.includes(me);
  const myTurn = state.phase === 'bet' && state.toAct === me;
  const timed = state.phase === 'bet' && state.endsAt > 0;
  const now = useNow(timed);
  const left = Math.max(0, Math.ceil((state.endsAt - now) / 1000));

  const owe = toCall(state, me);
  const minTo = Math.min(minRaiseTo(state), maxRaiseTo(state, me));
  const maxTo = maxRaiseTo(state, me);
  const canRaise = myTurn && maxTo > state.currentBet && state.chips[me] > owe;
  const [raiseTo, setRaiseTo] = useState(0);
  const [hint, setHint] = useState<Hint | null>(null);
  useEffect(() => {
    setRaiseTo(minTo);
    setHint(null);
  }, [state.turnNo, minTo]);
  const amount = Math.min(Math.max(raiseTo || minTo, minTo), maxTo);

  // Turn timer: the player to act reports time up; the others back it up a few seconds later in case that player is gone.
  useEffect(() => {
    if (!timed || !isPlayer) return;
    const wait = Math.max(0, state.endsAt - Date.now()) + (myTurn ? 0 : 3500);
    const id = window.setTimeout(() => dispatch({ type: 'timeout', turnNo: state.turnNo, now: Date.now() }), wait);
    return () => window.clearTimeout(id);
  }, [state.turnNo, state.endsAt, timed, isPlayer, myTurn]);

  const hintsLeft = Math.max(0, state.cfg.hints - (state.hintsUsed[me] ?? 0));
  const askHint = () => {
    dispatch({ type: 'hint' });
    setHint(suggest(state, me, seed()));
  };
  const presets = useMemo(() => {
    const p = pot(state) + owe;
    const clamp = (v: number) => Math.min(Math.max(Math.round(v), minTo), maxTo);
    return { half: clamp(state.currentBet + p / 2), pot: clamp(state.currentBet + p) };
  }, [state, owe, minTo, maxTo]);

  if (state.phase === 'idle') {
    return (
      <div className="mx-auto max-w-sm space-y-3 text-center">
        <p className="text-sm text-muted">{t('games.cards.seated', { names: state.players.map(nameOf).join(', ') })}</p>
        {isPlayer && <button className={`${btn} w-full`} onClick={() => dispatch({ type: 'deal', seed: seed(), now: Date.now() })}>{t('games.cards.deal')}</button>}
      </div>
    );
  }

  const result = state.result;
  const showCards = (id: string) => id === me || (!!result && result.shown.includes(id));

  const badge = (id: string) =>
    [id === state.button ? 'D' : '', id === state.sbId ? 'SB' : '', id === state.bbId ? 'BB' : ''].filter(Boolean).join(' ');

  const seatsView = (
    <div className="grid gap-2 sm:grid-cols-2">
      {state.players.map((id) => {
        const out = state.out.includes(id) && !state.seated.includes(id);
        const inHand = state.seated.includes(id);
        const folded = state.folded.includes(id);
        const cards = state.hole[id];
        const delta = result?.delta[id];
        const winner = result?.pots.some((p) => p.winners.includes(id));
        return (
          <div
            key={id}
            className={`rounded-theme border-theme p-2 text-sm ${state.phase === 'bet' && state.toAct === id ? 'border-primary bg-primary-soft' : winner ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface-2'} ${out || folded ? 'opacity-60' : ''}`}
          >
            <div className="flex justify-between gap-2">
              <b>
                {label(id)} <small className="text-muted">{badge(id)}</small>
              </b>
              <span className="tabular-nums">💰 {state.chips[id] ?? 0}</span>
            </div>
            {out ? (
              <p className="text-xs text-muted">{t('games.poker.out')}</p>
            ) : (
              inHand && (
                <>
                  <p className="text-xs text-muted">
                    {folded ? t('games.poker.folded') : state.allIn.includes(id) ? t('games.poker.allIn') : ''}
                    {(state.put[id] ?? 0) > 0 && !folded ? ` ${t('games.poker.bet', { n: state.put[id] })}` : ''}
                  </p>
                  {cards && !folded && (
                    <div className="mt-1 flex items-center gap-1">
                      {cards.map((c) => (showCards(id) ? <CardFace key={c} card={c} small /> : <Back key={c} small />))}
                      {result && result.shown.includes(id) && result.kind === 'showdown' && <b className="ml-2">{tDyn(`games.poker.cat_${result.cats[id]}`)}</b>}
                    </div>
                  )}
                  {delta !== undefined && <p className="font-bold">{delta > 0 ? `+${delta}` : delta}</p>}
                </>
              )
            )}
          </div>
        );
      })}
    </div>
  );

  const board = (
    <div className="flex flex-col items-center gap-1 rounded-theme bg-surface-2 p-3">
      <div className="flex gap-1">
        {Array.from({ length: 5 }, (_, i) => (state.board[i] !== undefined ? <CardFace key={i} card={state.board[i]} /> : <span key={i} className="inline-flex h-[4.5rem] w-12 rounded-md border border-dashed border-primary-soft sm:h-20 sm:w-14" />))}
      </div>
      <p className="text-sm">
        {t('games.poker.pot', { n: result ? result.pots.reduce((a, p) => a + p.amount, 0) : pot(state) })} · {tDyn(`games.poker.street_${state.street}`)}
      </p>
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted">{state.cfg.hands ? t('games.poker.handOf', { n: state.hand, total: state.cfg.hands }) : t('games.poker.hand', { n: state.hand })} · {t('games.poker.blinds', { sb: state.cfg.sb, bb: state.cfg.bb })}</span>
        {state.phase === 'bet' && (
          <b className="font-display text-primary" aria-live="polite">
            {myTurn ? t('games.cards.yourTurn') : t('games.cards.waitTurn', { name: nameOf(state.toAct) })}
          </b>
        )}
        {timed && <span className="tabular-nums">{t('games.draw.timeLeft', { s: left })}</span>}
      </div>

      {seatsView}
      {board}

      {state.phase === 'bet' && seated && (
        <div className="space-y-2 rounded-theme bg-surface-2 p-3">
          <div className="flex gap-1">{(state.hole[me] ?? []).map((c) => <CardFace key={c} card={c} />)}</div>
          {!state.folded.includes(me) && (
            <>
              <div className="flex flex-wrap gap-2">
                <button className={ghost} disabled={!myTurn} onClick={() => dispatch({ type: 'fold', now: Date.now() })}>{t('games.poker.fold')}</button>
                {owe === 0 ? (
                  <button className={btn} disabled={!myTurn} onClick={() => dispatch({ type: 'check', now: Date.now() })}>{t('games.poker.check')}</button>
                ) : (
                  <button className={btn} disabled={!myTurn} onClick={() => dispatch({ type: 'call', now: Date.now() })}>{t('games.poker.call', { n: owe })}</button>
                )}
                <button className={ghost} disabled={!myTurn || state.chips[me] === 0} onClick={() => dispatch({ type: 'allin', now: Date.now() })}>{t('games.poker.allInBtn', { n: maxTo })}</button>
                {state.cfg.hints > 0 && (
                  <button className={ghost} disabled={!myTurn || hintsLeft === 0} onClick={askHint}>{t('games.cards.hint', { n: hintsLeft })}</button>
                )}
              </div>
              {canRaise && (
                <div className="space-y-1">
                  <input type="range" className="w-full" aria-label={t('games.poker.raiseTo', { n: amount })} min={minTo} max={maxTo} step={Math.max(1, Math.min(state.cfg.sb, maxTo - minTo))} value={amount} onChange={(e) => setRaiseTo(Number(e.target.value))} />
                  <div className="flex flex-wrap items-center gap-2">
                    <button className={ghost} onClick={() => setRaiseTo(minTo)}>{t('games.poker.min')}</button>
                    <button className={ghost} onClick={() => setRaiseTo(presets.half)}>½</button>
                    <button className={ghost} onClick={() => setRaiseTo(presets.pot)}>{t('games.poker.potBtn')}</button>
                    <button className={btn} onClick={() => dispatch({ type: 'raise', to: amount, now: Date.now() })}>{t('games.poker.raiseTo', { n: amount })}</button>
                  </div>
                </div>
              )}
              {hint && (
                <p className="text-sm">
                  {t('games.poker.hintText', { pct: Math.round(hint.equity * 100), move: tDyn(`games.poker.move_${hint.move}`) })}
                </p>
              )}
            </>
          )}
          {state.folded.includes(me) && <p className="text-sm text-muted">{t('games.poker.youFolded')}</p>}
        </div>
      )}
      {state.phase === 'bet' && !seated && <p className="text-sm text-muted">{t('games.cards.watching')}</p>}

      {state.phase === 'result' && result && (
        <div className="space-y-2 rounded-theme bg-surface-2 p-3">
          <ul className="space-y-0.5 text-sm">
            {result.pots.map((p, i) => (
              <li key={i}>
                {t(p.winners.length > 1 ? 'games.poker.potSplit' : 'games.poker.potWon', { names: p.winners.map(nameOf).join(', '), n: p.amount })}
              </li>
            ))}
          </ul>
          {isPlayer && <button className={btn} onClick={() => dispatch({ type: 'deal', seed: seed(), now: Date.now() })}>{isLast(state) ? t('games.baicao.finish') : t('games.poker.nextHand')}</button>}
        </div>
      )}

      {state.phase === 'end' && (
        <div className="space-y-2 rounded-theme bg-surface-2 p-3">
          <b className="font-display text-primary">{t('games.baicao.matchOver')}</b>
          <ol className="text-sm">
            {[...state.players].sort((a, b) => state.chips[b] - state.chips[a]).map((id, i) => (
              <li key={id}>{i + 1}. {label(id)} — 💰 {state.chips[id]}</li>
            ))}
          </ol>
          {isPlayer && <button className={btn} onClick={() => dispatch({ type: 'deal', seed: seed(), now: Date.now() })}>{t('games.baicao.rematch')}</button>}
        </div>
      )}
    </div>
  );
}
