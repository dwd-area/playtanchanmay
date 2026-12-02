import { useEffect, useState } from 'react';
import { useT } from '@/i18n';
import type { GameViewProps } from '../types';
import { CardFace } from '../cards/CardFace';
import { sortCards } from '../cards/cards';
import { betRange, evaluate, isLast, phaseKey, type BAction, type BState } from './logic';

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

const Back = () => (
  <span aria-hidden className="inline-flex h-[4.5rem] w-12 shrink-0 rounded-md border border-black/30 bg-primary shadow sm:h-20 sm:w-14" />
);

export function BaicaoView({ state, me, dispatch, names = {} }: GameViewProps<BState, BAction>) {
  const { t } = useT();
  const nameOf = (id: string) => names[id] ?? '?';
  const seated = state.seated.includes(me);
  const timed = (state.phase === 'bet' || state.phase === 'reveal') && state.endsAt > 0;
  const now = useNow(timed);
  const left = Math.max(0, Math.ceil((state.endsAt - now) / 1000));
  const [bet, setBet] = useState(0);
  const [lo, hi] = betRange(state, me);
  const key = phaseKey(state);

  // Round 1 has no clock until a screen starts it.
  useEffect(() => {
    if (seated && state.phase === 'bet' && state.endsAt === 0) dispatch({ type: 'arm', now: Date.now() });
  }, [state.phase, state.endsAt, seated]);

  // Everyone reports time up (the first report wins; the rest are ignored).
  useEffect(() => {
    if (!timed || !seated) return;
    const id = window.setTimeout(() => dispatch({ type: 'timeout', key, seed: seed(), now: Date.now() }), Math.max(0, state.endsAt - Date.now()) + 300);
    return () => window.clearTimeout(id);
  }, [key, state.endsAt, timed, seated]);

  useEffect(() => setBet((b) => Math.min(Math.max(b || lo, lo), hi)), [lo, hi, state.round]);

  const myHand = state.hands[me] ?? [];
  const iBet = me in state.bets;
  const iRevealed = state.revealed.includes(me);
  const label = (id: string, extra = '') => `${nameOf(id)}${id === me ? ` ${t('room.you')}` : ''}${extra}`;

  const players = (
    <div className="grid gap-2 sm:grid-cols-2">
      {state.players.map((id) => {
        const out = state.out.includes(id);
        const cards = state.hands[id];
        const shown = state.revealed.includes(id) || id === me;
        const info = cards && shown ? evaluate(cards) : null;
        const delta = state.result?.delta[id];
        return (
          <div key={id} className={`rounded-theme border-theme p-2 text-sm ${state.result?.winner === id ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface-2'} ${out ? 'opacity-50' : ''}`}>
            <div className="flex justify-between gap-2">
              <b>{label(id)}</b>
              <span className="tabular-nums">💰 {state.chips[id] ?? 0}</span>
            </div>
            {out ? (
              <p className="text-xs text-muted">{t('games.baicao.out')}</p>
            ) : (
              <>
                <p className="text-xs text-muted">
                  {state.phase === 'bet' && (id in state.bets ? t('games.baicao.betDone') : t('games.baicao.betting'))}
                  {state.phase !== 'bet' && state.bets[id] !== undefined && t('games.baicao.betIs', { n: state.bets[id] })}
                  {state.phase === 'reveal' && ` · ${state.revealed.includes(id) ? t('games.baicao.shown') : t('games.baicao.hidden')}`}
                </p>
                {cards && (
                  <div className="mt-1 flex items-center gap-1">
                    {(shown ? sortCards(cards) : cards).map((c) => (shown ? <CardFace key={c} card={c} small /> : <span key={c} className="inline-flex h-12 w-8 rounded-md border border-black/30 bg-primary shadow" />))}
                    {info && (
                      <b className="ml-2">
                        {info.baTay ? t('games.baicao.baTay') : info.score === 0 ? t('games.baicao.bu') : t('games.baicao.nut', { n: info.score })}
                      </b>
                    )}
                  </div>
                )}
                {delta !== undefined && <p className="font-bold">{delta > 0 ? `+${delta}` : delta}</p>}
              </>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted">
          {state.cfg.rounds ? t('games.baicao.roundOf', { n: state.round, total: state.cfg.rounds }) : t('games.baicao.round', { n: state.round })}
        </span>
        {timed && <span className="tabular-nums">{t('games.draw.timeLeft', { s: left })}</span>}
      </div>

      {players}

      {state.phase === 'bet' && seated && (
        <div className="space-y-2 rounded-theme bg-surface-2 p-3">
          {iBet ? (
            <p className="text-sm">{t('games.baicao.waitBets', { n: Object.keys(state.bets).length, total: state.seated.length })}</p>
          ) : (
            <>
              <label className="block text-sm">
                {t('games.baicao.yourBet', { n: bet })}
                <input type="range" className="w-full" min={lo} max={hi} step={lo >= 10 ? 10 : 1} value={bet} disabled={lo === hi} onChange={(e) => setBet(Number(e.target.value))} />
              </label>
              <div className="flex flex-wrap gap-2">
                <button className={ghost} onClick={() => setBet(lo)}>{t('games.baicao.min')}</button>
                <button className={ghost} onClick={() => setBet(hi)}>{t('games.baicao.max')}</button>
                <button className={btn} onClick={() => dispatch({ type: 'bet', amount: bet, seed: seed(), now: Date.now() })}>{t('games.baicao.placeBet')}</button>
              </div>
            </>
          )}
        </div>
      )}

      {state.phase === 'reveal' && seated && (
        <div className="space-y-2 rounded-theme bg-surface-2 p-3">
          <p className="text-sm">{t('games.baicao.yourCards')}</p>
          <div className="flex gap-1">{sortCards(myHand).map((c) => <CardFace key={c} card={c} />)}</div>
          <button className={btn} disabled={iRevealed} onClick={() => dispatch({ type: 'reveal', now: Date.now() })}>
            {iRevealed ? t('games.baicao.waitReveal', { n: state.revealed.length, total: state.seated.length }) : t('games.baicao.showCards')}
          </button>
        </div>
      )}

      {(state.phase === 'bet' || state.phase === 'reveal') && !seated && <p className="text-sm text-muted">{t('games.cards.watching')}</p>}

      {state.phase === 'result' && state.result && (
        <div className="space-y-2 rounded-theme bg-surface-2 p-3">
          <b className="font-display text-primary">
            {t(state.result.baTay ? 'games.baicao.winBaTay' : 'games.baicao.win', { name: nameOf(state.result.winner) })}
          </b>
          {seated || state.players.includes(me) ? (
            <div>
              <button className={btn} onClick={() => dispatch({ type: 'next', now: Date.now() })}>
                {isLast(state) ? t('games.baicao.finish') : t('games.baicao.nextRound')}
              </button>
            </div>
          ) : null}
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
          {state.players.includes(me) && <button className={btn} onClick={() => dispatch({ type: 'rematch', now: Date.now() })}>{t('games.baicao.rematch')}</button>}
        </div>
      )}
    </div>
  );
}
