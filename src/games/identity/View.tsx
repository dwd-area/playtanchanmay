import { useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n';
import type { GameViewProps } from '../types';
import { agentCount, groupSize, LABELS, MAX_PLAYERS, MAX_ROUNDS, MIN_PLAYERS, questionsFor, targetOf, type IAction, type IState, type Winner } from './logic';
import { QSETS } from './questions';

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
const seed = () => Math.floor(Math.random() * 2 ** 32);

export function IdentityView({ state, me, dispatch, names = {} }: GameViewProps<IState, IAction>) {
  const { t, tDyn } = useT();
  const nameOf = (id: string) => names[id] ?? '?';
  const isPlayer = state.players.includes(me);
  const here = isPlayer && !state.gone.includes(me);
  const timed = state.phase === 'answer' || state.phase === 'debate' || state.phase === 'predict';
  const now = useNow(timed);
  const left = Math.max(0, Math.ceil((state.endsAt - now) / 1000));

  // My secret identity is hidden until I tap, so a neighbour cannot read it off my screen.
  const [showId, setShowId] = useState(false);
  useEffect(() => setShowId(false), [state.games]);

  // Drafts of my answer and my prediction. The latest values are kept in refs so a timer can submit them.
  const roundKey = `${state.games}:${state.round}`;
  const [draft, setDraft] = useState('');
  const [qi, setQi] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const draftRef = useRef('');
  const qiRef = useRef(0);
  const selRef = useRef<string[]>([]);
  draftRef.current = draft;
  qiRef.current = qi;
  selRef.current = sel;
  useEffect(() => {
    setDraft('');
    setQi(0);
    setSel([]);
  }, [roundKey]);

  // Time is up: I send what I have, and a moment later anyone reports it in case I am gone.
  useEffect(() => {
    if (!here || !timed) return;
    const phase = state.phase;
    const wait = Math.max(0, state.endsAt - Date.now());
    const own = window.setTimeout(() => {
      if (phase === 'answer' && !(me in state.answers)) dispatch({ type: 'answer', text: draftRef.current, qi: qiRef.current, now: Date.now() });
      if (phase === 'predict' && !(me in state.picks)) dispatch({ type: 'lock', picks: selRef.current, now: Date.now() });
    }, wait);
    const back = window.setTimeout(() => dispatch({ type: 'timeup', now: Date.now() }), wait + 3500 + Math.random() * 1500);
    return () => {
      window.clearTimeout(own);
      window.clearTimeout(back);
    };
  }, [state.phase, state.endsAt, state.round, here]);

  // Someone who left the room is dropped after a short grace period, so the others can carry on.
  const absent = state.players.filter((id) => !(id in names) && !state.gone.includes(id)).join(',');
  useEffect(() => {
    if (!absent || !isPlayer || state.phase === 'lobby' || state.phase === 'end') return;
    const id = window.setTimeout(() => absent.split(',').forEach((x) => dispatch({ type: 'drop', id: x, now: Date.now() })), 5000);
    return () => window.clearTimeout(id);
  }, [absent, state.phase, isPlayer]);

  const label = (team: number) => LABELS[team];
  const modeName = state.mode ? tDyn(`games.identity.mode_${state.mode}`) : '';
  const idText = (id: string) => (state.ids[id] ?? []).map(label).join(' + ');

  // ── Lobby ──
  if (state.phase === 'lobby') {
    const ok = state.players.length >= MIN_PLAYERS && state.players.length <= MAX_PLAYERS;
    return (
      <div className="mx-auto max-w-sm space-y-3 text-center">
        <p>{t('games.identity.intro')}</p>
        <ul className="rounded-theme bg-surface-2 p-3 text-sm">
          {state.players.map((id) => (
            <li key={id}>● {nameOf(id)}{id === me ? ` ${t('room.you')}` : ''}</li>
          ))}
        </ul>
        {!ok && <p className="text-sm text-accent">{t('games.identity.needPlayers', { min: MIN_PLAYERS, max: MAX_PLAYERS })}</p>}
        {isPlayer && (
          <button className={`${btn} w-full`} disabled={!ok} onClick={() => dispatch({ type: 'deal', seed: seed() })}>
            {t('games.identity.start')}
          </button>
        )}
      </div>
    );
  }

  // ── End ──
  if (state.phase === 'end') {
    const draw = state.winners.length === 0;
    const winText = (w: Winner) => (w === 'da' ? t('games.identity.winAgents') : t('games.identity.winTeam', { team: label(Number(w[1])) }));
    return (
      <div className="mx-auto max-w-md space-y-3">
        <h3 className="font-display text-lg text-primary">
          {draw ? t('games.identity.draw', { max: MAX_ROUNDS }) : state.winners.map(winText).join(' · ')}
        </h3>
        <p className="text-sm text-muted">{t('games.identity.modeIs', { mode: modeName })}</p>
        <ul className="space-y-1 text-sm">
          {state.players.map((id) => {
            const target = targetOf(state, id);
            const picked = state.picks[id] ?? [];
            const right = picked.length === target.length && picked.every((x) => target.includes(x));
            const agent = state.ids[id].length === 2;
            return (
              <li key={id} className="rounded-theme bg-surface-2 p-2">
                <b className="text-primary">{nameOf(id)}</b>: {idText(id)}
                {agent ? ` · ${t('games.identity.agentTag')}` : ''}
                <div className="text-xs text-muted">
                  {t('games.identity.picked', { list: picked.length ? picked.map(nameOf).join(', ') : t('games.identity.nobody') })} {right ? '✓' : '✗'}
                </div>
              </li>
            );
          })}
        </ul>
        {isPlayer && (
          <button className={`${btn} w-full`} onClick={() => dispatch({ type: 'next', seed: seed(), now: Date.now() })}>
            {t('games.common.playAgain')}
          </button>
        )}
      </div>
    );
  }

  // ── In game ──
  const mine = state.ids[me];
  const card = isPlayer && mine && (
    <div className="rounded-theme border-theme border-primary-soft bg-surface-2 p-3 text-center">
      <button className="text-xs text-muted underline" onClick={() => setShowId((v) => !v)}>
        {showId ? t('games.identity.hide') : t('games.identity.show')}
      </button>
      {showId ? (
        <div className="mt-1 space-y-1">
          {mine.length === 1 ? (
            <>
              <b className="block font-display text-2xl text-primary">{t('games.identity.idPure', { team: label(mine[0]) })}</b>
              <span className="block text-sm">{t('games.identity.groupSize', { team: label(mine[0]), n: groupSize(state, mine[0]) })}</span>
              <span className="block text-xs text-muted">{t('games.identity.goalPure')}</span>
            </>
          ) : (
            <>
              <b className="block font-display text-2xl text-primary">{t('games.identity.idAgent', { a: label(mine[0]), b: label(mine[1]) })}</b>
              {mine.map((tm) => (
                <span key={tm} className="block text-sm">{t('games.identity.groupSize', { team: label(tm), n: groupSize(state, tm) })}</span>
              ))}
              <span className="block text-sm">{t('games.identity.agentsCount', { n: agentCount(state) })}</span>
              <span className="block text-xs text-muted">{t('games.identity.goalAgent')}</span>
            </>
          )}
        </div>
      ) : (
        <b className="mt-1 block font-display text-2xl text-muted">• • •</b>
      )}
      {state.gone.includes(me) && <span className="block text-xs text-accent">{t('games.identity.youLeft')}</span>}
    </div>
  );

  let main: React.ReactNode = null;

  if (state.phase === 'reveal') {
    main = (
      <div className="space-y-2 text-center">
        <p>{t('games.identity.revealHint')}</p>
        {here && (
          <button className={btn} disabled={state.ready.includes(me)} onClick={() => dispatch({ type: 'ready', now: Date.now() })}>
            {state.ready.includes(me) ? t('games.identity.waitingOthers', { done: state.ready.length, total: state.players.length - state.gone.length }) : t('games.identity.ready')}
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'answer') {
    const qs = questionsFor(state, me);
    const answered = me in state.answers;
    main = (
      <div className="space-y-2">
        <p className="text-center text-sm text-muted">{t('games.identity.topic', { topic: QSETS[state.set].topic })}</p>
        {here && qs.length > 0 && (
          <div className="space-y-2">
            {qs.length > 1 && <p className="text-xs text-muted">{t('games.identity.pickOne')}</p>}
            {qs.map((q, i) => (
              <label key={i} className={`block rounded-theme border-theme p-2 text-sm ${qs.length > 1 && qi === i ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface-2'}`}>
                {qs.length > 1 && <input type="radio" className="mr-2" name="q" checked={qi === i} disabled={answered} onChange={() => setQi(i)} />}
                {q}
              </label>
            ))}
            <textarea
              className="h-20 w-full rounded-theme bg-surface-2 p-2"
              value={draft}
              maxLength={100}
              disabled={answered}
              placeholder={t('games.identity.answerPlaceholder')}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button className={`${btn} w-full`} disabled={answered} onClick={() => dispatch({ type: 'answer', text: draft, qi, now: Date.now() })}>
              {answered ? t('games.identity.answered') : t('games.identity.send')}
            </button>
          </div>
        )}
        <p className="text-center text-xs text-muted">{t('games.identity.answersIn', { done: Object.keys(state.answers).length, total: state.players.length - state.gone.length })}</p>
      </div>
    );
  }

  if (state.phase === 'debate') {
    main = (
      <div className="space-y-2">
        <p className="text-center text-sm">{t('games.identity.debateHint')}</p>
        <ul className="space-y-1 text-sm" aria-live="polite">
          {state.shown.map((x) => (
            <li key={x.id} className="rounded-theme bg-surface-2 p-2">
              <b className="text-primary">{nameOf(x.id)}</b>: {x.text || <i className="text-muted">{t('games.identity.skipped')}</i>}
            </li>
          ))}
        </ul>
        {here && (
          <button className={`${btn} w-full`} disabled={state.ready.includes(me)} onClick={() => dispatch({ type: 'ready', now: Date.now() })}>
            {state.ready.includes(me) ? t('games.identity.waitingOthers', { done: state.ready.length, total: state.players.length - state.gone.length }) : t('games.identity.readyPredict')}
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'predict') {
    const locked = me in state.picks;
    const toggle = (id: string) => setSel((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
    main = (
      <div className="space-y-2">
        <p className="text-center text-sm">{t('games.identity.predictHint')}</p>
        {here && (
          <>
            <div className="flex flex-wrap justify-center gap-2">
              {state.players.filter((id) => id !== me).map((id) => (
                <button
                  key={id}
                  disabled={locked}
                  className={`rounded-theme border-theme px-3 py-2 ${(locked ? state.picks[me] : sel).includes(id) ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface-2'}`}
                  onClick={() => toggle(id)}
                >
                  {nameOf(id)}
                </button>
              ))}
            </div>
            <button className={`${btn} w-full`} disabled={locked} onClick={() => dispatch({ type: 'lock', picks: sel, now: Date.now() })}>
              {locked ? t('games.identity.locked') : t('games.identity.lock')}
            </button>
          </>
        )}
        <p className="text-center text-xs text-muted">{t('games.identity.locksIn', { done: Object.keys(state.picks).length, total: state.players.length - state.gone.length })}</p>
      </div>
    );
  }

  if (state.phase === 'result') {
    main = (
      <div className="space-y-3 text-center">
        <p className="font-display text-lg text-primary">{t('games.identity.resultNone')}</p>
        {here && (
          <button className={btn} onClick={() => dispatch({ type: 'next', seed: seed(), now: Date.now() })}>
            {t('games.identity.nextRound')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted">{t('games.identity.roundN', { n: state.round, max: MAX_ROUNDS })} · {tDyn(`games.identity.phase_${state.phase}`)}</span>
        {timed && <span className="tabular-nums">{t('games.identity.timeLeft', { s: left })}</span>}
      </div>
      {card}
      {main}
    </div>
  );
}
