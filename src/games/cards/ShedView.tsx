import { useEffect, useMemo, useState } from 'react';
import { useT } from '@/i18n';
import type { GameViewProps } from '../types';
import { CardFace } from './CardFace';
import { sortCards } from './cards';
import { beats, classify } from './rules';
import { DevilLayer } from './devil/DevilLayer';
import { chopPoints, SAM_POINTS, suggestPlay, type CAction, type CState } from './shed';

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

const btn = 'rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50';
const ghost = 'rounded-theme border-theme border-primary-soft px-3 py-2 disabled:opacity-50';
const seed = () => Math.floor(Math.random() * 2 ** 32);

/** One screen for Tiến lên and Sâm lốc: the rules differ in cards/rules.ts, the table is the same. */
export function ShedView({ state, me, dispatch, names = {}, avatars }: GameViewProps<CState, CAction>) {
  const { t, tDyn } = useT();
  const nameOf = (id: string) => names[id] ?? '?';
  const isPlayer = state.players.includes(me);
  const myHand = state.hands[me] ?? [];
  const myTurn = state.phase === 'play' && state.turn === me;
  const timed = state.phase === 'play' && state.endsAt > 0;
  const now = useNow(timed);
  const left = Math.max(0, Math.ceil((state.endsAt - now) / 1000));
  const [picked, setPicked] = useState<number[]>([]);
  const [hintMsg, setHintMsg] = useState('');

  // Forget the selection when the turn moves on or cards leave the hand.
  useEffect(() => {
    setPicked((p) => p.filter((c) => myHand.includes(c)));
    setHintMsg('');
  }, [state.turnNo, myHand.length]);

  // Turn timer: the player to move reports time up; the others back up a few seconds later in case that player is gone.
  useEffect(() => {
    if (!timed || !isPlayer) return;
    const wait = Math.max(0, state.endsAt - Date.now()) + (myTurn ? 0 : 3500);
    const id = window.setTimeout(() => dispatch({ type: 'timeout', turnNo: state.turnNo, now: Date.now() }), wait);
    return () => window.clearTimeout(id);
  }, [state.turnNo, state.endsAt, timed, isPlayer, myTurn]);

  const combo = useMemo(() => classify(picked, state.variant), [picked, state.variant]);
  const problem = useMemo(() => {
    if (!picked.length) return '';
    if (!state.cfg.strict) return '';
    if (!combo) return t('games.cards.notLegal');
    if (state.trick && !beats(state.trick.combo, combo, state.variant)) return t('games.cards.notBeat');
    if (state.mustInclude !== null && !picked.includes(state.mustInclude)) return t('games.cards.mustInclude');
    return '';
  }, [picked, combo, state, t]);

  const toggle = (c: number) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));
  const hintsLeft = Math.max(0, state.cfg.hints - (state.hintsUsed[me] ?? 0));
  const kindName = (k: string) => tDyn(`games.cards.kind_${k}`);

  const ranking = [...state.players].sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0));
  const scores = (
    <ol className="space-y-0.5 text-sm">
      {ranking.map((id) => (
        <li key={id} className="flex justify-between gap-2">
          <span>{nameOf(id)}{id === me ? ` ${t('room.you')}` : ''}{'👼'.repeat(Math.min(3, state.devil?.halos[id] ?? 0))}</span>
          <b>{state.scores[id] ?? 0}</b>
        </li>
      ))}
    </ol>
  );

  const resultText = (() => {
    const r = state.result;
    if (!r) return '';
    const who = r.winner ? nameOf(r.winner) : '';
    switch (r.kind) {
      case 'normal': return t('games.cards.res_normal', { name: who });
      case 'instant': return t('games.cards.res_instant', { name: who, reason: tDyn(`games.cards.reason_${r.reason}`) });
      case 'chop': return t('games.cards.res_chop', { winner: who, loser: nameOf(r.loser ?? '') });
      case 'samOk': return t('games.cards.res_samOk', { name: who });
      case 'samFail': return t('games.cards.res_samFail', { name: nameOf(r.loser ?? ''), winner: who });
    }
  })();

  // ── Waiting to deal ──
  if (state.phase === 'idle') {
    return (
      <div className="mx-auto max-w-sm space-y-3 text-center">
        <p className="text-sm text-muted">{t('games.cards.seated', { names: state.players.map(nameOf).join(', ') })}</p>
        {isPlayer && <button className={`${btn} w-full`} onClick={() => dispatch({ type: 'deal', seed: seed(), now: Date.now() })}>{t('games.cards.deal')}</button>}
      </div>
    );
  }

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span className="text-muted">
        {state.cfg.games ? t('games.cards.gameOf', { n: state.games, total: state.cfg.games }) : t('games.cards.gameN', { n: state.games })}
      </span>
      {state.phase === 'play' && (
        <b className="font-display text-primary" aria-live="polite">
          {myTurn ? t('games.cards.yourTurn') : t('games.cards.waitTurn', { name: nameOf(state.turn) })}
        </b>
      )}
      {timed && <span className="tabular-nums">{t('games.draw.timeLeft', { s: left })}</span>}
    </div>
  );

  // ── Opponents ──
  const opponents = (
    <div className="flex flex-wrap gap-2">
      {state.players.filter((id) => id !== me).map((id) => {
        const place = state.finished.indexOf(id);
        return (
          <div key={id} className={`rounded-theme border-theme px-3 py-2 text-sm ${state.phase === 'play' && state.turn === id ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface-2'}`}>
            <b>{nameOf(id)}</b>
            <div className="text-xs text-muted">
              {place >= 0 ? t('games.cards.out', { n: place + 1 }) : t('games.cards.cardsLeft', { n: state.hands[id]?.length ?? 0 })}
              {state.passed.includes(id) ? ` · ${t('games.cards.passed')}` : ''}
              {state.declarer === id ? ` · ${t('games.cards.sam')}` : ''}
            </div>
          </div>
        );
      })}
    </div>
  );

  // ── Table ──
  const table = (
    <div className="flex min-h-[6.5rem] flex-col items-center justify-center gap-1 rounded-theme bg-surface-2 p-3">
      {state.phase === 'declare' ? (
        <>
          <p className="text-center text-sm">{t('games.cards.declareHint')}</p>
          {isPlayer && !state.declined.includes(me) ? (
            <div className="flex gap-2">
              <button className={btn} onClick={() => dispatch({ type: 'declare', sam: true, now: Date.now() })}>{t('games.cards.callSam')}</button>
              <button className={ghost} onClick={() => dispatch({ type: 'declare', sam: false, now: Date.now() })}>{t('games.cards.noCall')}</button>
            </div>
          ) : (
            <p className="text-xs text-muted">{t('games.cards.declWaiting', { n: state.declined.length, total: state.players.length })}</p>
          )}
        </>
      ) : state.trick ? (
        <>
          <div className="flex flex-wrap justify-center gap-1">
            {state.trick.cards.map((c) => <CardFace key={c} card={c} small />)}
          </div>
          <p className="text-xs text-muted">{t('games.cards.trickBy', { name: nameOf(state.trick.by), kind: kindName(state.trick.combo.kind) })}</p>
        </>
      ) : state.phase === 'play' ? (
        <p className="text-sm text-muted">{state.mustInclude !== null && state.turn === me ? t('games.cards.leadFirst') : t('games.cards.leadAny')}</p>
      ) : null}
    </div>
  );

  // ── Result / end ──
  const result =
    (state.phase === 'result' || state.phase === 'end') && state.result ? (
      <div className="space-y-2 rounded-theme bg-surface-2 p-3">
        <b className="font-display text-primary">{state.phase === 'end' ? t('games.cards.matchOver') : resultText}</b>
        {state.phase === 'end' && <p className="text-sm">{resultText}</p>}
        <ul className="text-sm">
          {state.players.map((id) => {
            const d = state.result!.delta[id] ?? 0;
            return <li key={id}>{nameOf(id)}: {d > 0 ? `+${d}` : d}</li>;
          })}
        </ul>
        {isPlayer && (
          <button className={btn} onClick={() => dispatch({ type: 'deal', seed: seed(), now: Date.now() })}>
            {state.phase === 'end' ? t('games.cards.newMatch') : t('games.cards.nextGame')}
          </button>
        )}
      </div>
    ) : null;

  // ── My hand ──
  const hand = isPlayer && (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1 pt-2">
        {sortCards(myHand).map((c) => (
          <CardFace key={c} card={c} selected={picked.includes(c)} disabled={!myTurn} onClick={() => toggle(c)} />
        ))}
        {!myHand.length && <p className="text-sm text-muted">{t('games.cards.handEmpty')}</p>}
      </div>
      {state.phase === 'play' && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <button className={btn} disabled={!myTurn || !picked.length || !!problem} onClick={() => { dispatch({ type: 'play', cards: picked, now: Date.now() }); setPicked([]); }}>
              {t('games.cards.play')}
            </button>
            <button className={ghost} disabled={!myTurn || !state.trick || state.declarer === me} onClick={() => dispatch({ type: 'pass', now: Date.now() })}>
              {t('games.cards.pass')}
            </button>
            <button className={ghost} disabled={!picked.length} onClick={() => setPicked([])}>{t('games.cards.clear')}</button>
            {state.cfg.hints > 0 && (
              <button
                className={ghost}
                disabled={!myTurn || hintsLeft === 0}
                onClick={() => {
                  const sug = suggestPlay(state, me);
                  dispatch({ type: 'hint' });
                  setPicked(sug ?? []);
                  setHintMsg(sug ? '' : t('games.cards.hintPass'));
                }}
              >
                💡 {t('games.cards.hint', { n: hintsLeft })}
              </button>
            )}
          </div>
          {(problem || hintMsg) && <p className="text-xs text-accent">{problem || hintMsg}</p>}
          {!problem && combo && picked.length > 0 && <p className="text-xs text-muted">{kindName(combo.kind)}</p>}
        </div>
      )}
    </div>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_200px]">
      <div className="min-w-0 space-y-3">
        {header}
        {opponents}
        {table}
        {state.variant === 'samloc' && <DevilLayer state={state} me={me} names={names} avatars={avatars} dispatch={dispatch} />}
        {result}
        {hand}
        {!isPlayer && <p className="text-center text-sm text-muted">{t('games.cards.watching')}</p>}
      </div>
      <aside className="space-y-3">
        <div>
          <h3 className="mb-1 font-display text-sm text-primary">{t('games.draw.scores')}</h3>
          {scores}
        </div>
        {state.variant === 'samloc' && <p className="text-xs text-muted">{t('games.cards.samNote', { n: SAM_POINTS, chop: chopPoints(state.players.length) })}</p>}
      </aside>
    </div>
  );
}
