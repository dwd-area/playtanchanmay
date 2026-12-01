import { useEffect, useRef, useState } from 'react';
import { MicButton } from '@/features/speech/MicButton';
import { useT } from '@/i18n';
import type { GameViewProps } from '../types';
import { MAX_PLAYERS, MIN_PLAYERS, roleCounts, type Role, type UAction, type UState } from './logic';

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

export function UndercoverView({ state, me, dispatch, chan, names = {} }: GameViewProps<UState, UAction>) {
  const { t, tDyn } = useT();
  const nameOf = (id: string) => names[id] ?? '?';
  const isPlayer = state.players.includes(me);
  const alive = state.alive.includes(me);
  const timed = state.phase === 'describe' || state.phase === 'discuss' || state.phase === 'vote';
  const now = useNow(timed);
  const left = Math.max(0, Math.ceil((state.endsAt - now) / 1000));
  const speaker = state.phase === 'describe' ? state.order[state.turn] : undefined;
  const mySpeech = speaker === me;

  // Draft of my hint (speech or typing), also shown live to the others.
  const [draft, setDraft] = useState('');
  const [interim, setInterim] = useState('');
  const draftRef = useRef('');
  draftRef.current = draft;
  const [live, setLive] = useState<{ key: string; text: string } | null>(null);
  const turnKey = `${state.round}:${state.turn}`;

  useEffect(() => {
    setDraft('');
    setInterim('');
  }, [turnKey, state.phase]);

  useEffect(() => chan?.on('und:live', (d: { key: string; text: string }) => setLive(d)), [chan]);
  useEffect(() => {
    if (!mySpeech || !chan) return;
    const id = window.setTimeout(() => chan.send('und:live', { key: turnKey, text: `${draft} ${interim}`.trim() }), 250);
    return () => window.clearTimeout(id);
  }, [draft, interim, mySpeech, turnKey]);

  // The speaker's own device sends their text when time is up; the others back up a few seconds later in case the speaker is gone.
  useEffect(() => {
    if (state.phase !== 'describe' || !isPlayer || !alive) return;
    const turn = state.turn;
    const wait = Math.max(0, state.endsAt - Date.now()) + (mySpeech ? 0 : 3500);
    const id = window.setTimeout(() => {
      if (mySpeech) dispatch({ type: 'hint', text: draftRef.current, turn, now: Date.now() });
      else dispatch({ type: 'timeup', turn, now: Date.now() });
    }, wait);
    return () => window.clearTimeout(id);
  }, [state.phase, state.round, state.turn, mySpeech, isPlayer, alive]);

  // Discussion and voting have a clock too; any player reports when it is over.
  useEffect(() => {
    if ((state.phase !== 'discuss' && state.phase !== 'vote') || !isPlayer || !alive) return;
    const id = window.setTimeout(() => dispatch({ type: 'timeup', turn: 0, now: Date.now() }), Math.max(0, state.endsAt - Date.now()) + 1500 + Math.random() * 1500);
    return () => window.clearTimeout(id);
  }, [state.phase, state.endsAt, isPlayer, alive]);

  // Someone who left (not in the room any more) is dropped after a short grace period.
  const absent = state.alive.filter((id) => !(id in names)).join(',');
  useEffect(() => {
    if (!absent || !isPlayer || state.phase === 'end') return;
    const id = window.setTimeout(() => absent.split(',').forEach((x) => dispatch({ type: 'drop', id: x, now: Date.now() })), 5000);
    return () => window.clearTimeout(id);
  }, [absent, state.phase, isPlayer]);

  const ranking = [...state.players].sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0));
  const scores = (
    <ol className="space-y-0.5 text-sm">
      {ranking.map((id) => (
        <li key={id} className={`flex justify-between gap-2 ${state.phase !== 'lobby' && !state.alive.includes(id) ? 'text-muted line-through' : ''}`}>
          <span>{nameOf(id)}{id === me ? ` ${t('room.you')}` : ''}</span>
          <b>{state.scores[id] ?? 0}</b>
        </li>
      ))}
    </ol>
  );

  const roleLabel = (r: Role) => t(`games.undercover.role_${r}` as 'games.undercover.role_civ');

  const hints = (
    <div className="space-y-1 text-sm" aria-live="polite">
      {Array.from({ length: state.round }, (_, i) => i + 1).map((r) => {
        const list = state.hints.filter((h) => h.round === r);
        if (!list.length) return null;
        return (
          <div key={r}>
            <h4 className="font-display text-xs text-muted">{t('games.undercover.roundN', { n: r })}</h4>
            <ul>
              {list.map((h, i) => (
                <li key={i} className={state.alive.includes(h.id) ? undefined : 'text-muted'}>
                  <b className="text-primary">{nameOf(h.id)}</b>: {h.text || <i className="text-muted">{t('games.undercover.skipped')}</i>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );

  // ── Lobby: players join, then anyone who joined deals ──
  if (state.phase === 'lobby') {
    const n = state.players.length;
    const ok = n >= MIN_PLAYERS;
    const rc = roleCounts(Math.max(n, MIN_PLAYERS), state.cfg);
    return (
      <div className="mx-auto max-w-sm space-y-3 text-center">
        <p>{t('games.undercover.intro')}</p>
        <div className="rounded-theme bg-surface-2 p-3">
          <h4 className="mb-1 font-display text-sm text-primary">{t('games.undercover.joined', { n, max: MAX_PLAYERS })}</h4>
          {n ? (
            <ul className="text-sm">
              {state.players.map((id) => (
                <li key={id}>● {nameOf(id)}{id === me ? ` ${t('room.you')}` : ''}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{t('games.undercover.nobodyYet')}</p>
          )}
        </div>
        <p className="text-sm text-muted">
          {t('games.undercover.setup', { n: Math.max(n, MIN_PLAYERS), und: rc.und })}
          {rc.white ? ` · ${t('games.undercover.role_white')}` : ''}
        </p>
        {!ok && <p className="text-sm text-accent">{t('games.undercover.needMore', { n: MIN_PLAYERS - n })}</p>}
        <div className="flex gap-2">
          {isPlayer ? (
            <>
              <button className={`${btn} flex-1`} disabled={!ok} onClick={() => dispatch({ type: 'deal', seed: seed() })}>{t('games.undercover.start')}</button>
              <button className="rounded-theme border-theme border-primary-soft px-3 py-2" onClick={() => dispatch({ type: 'leave' })}>{t('games.undercover.leave')}</button>
            </>
          ) : (
            <button className={`${btn} flex-1`} disabled={n >= MAX_PLAYERS} onClick={() => dispatch({ type: 'join' })}>{t('games.undercover.join')}</button>
          )}
        </div>
      </div>
    );
  }

  // ── End ──
  if (state.phase === 'end') {
    return (
      <div className="mx-auto max-w-md space-y-3">
        <h3 className="font-display text-primary">{t(`games.undercover.win_${state.winner ?? 'civ'}` as 'games.undercover.win_civ')}</h3>
        <p className="text-sm">{t('games.undercover.words', { civ: state.civWord, und: state.undWord })}</p>
        {state.out && <p className="text-sm text-muted">{t('games.undercover.lastOut', { name: nameOf(state.out.id), role: roleLabel(state.out.role) })}</p>}
        <ul className="text-sm">
          {state.players.map((id) => (
            <li key={id}>{nameOf(id)}: {roleLabel(state.roles[id])}{state.roles[id] !== 'white' ? ` (${state.words[id]})` : ''}</li>
          ))}
        </ul>
        {scores}
        {isPlayer ? (
          <button className={`${btn} w-full`} onClick={() => dispatch({ type: 'next', seed: seed(), now: Date.now() })}>{t('games.common.playAgain')}</button>
        ) : (
          <button className={`${btn} w-full`} disabled={state.players.length >= MAX_PLAYERS} onClick={() => dispatch({ type: 'join' })}>{t('games.undercover.joinNext')}</button>
        )}
      </div>
    );
  }

  // ── In game ──
  const myWord = state.words[me];
  const card = isPlayer && (
    <div className="rounded-theme border-theme border-primary-soft bg-surface-2 p-3 text-center">
      <span className="text-xs text-muted">{t('games.undercover.yourWord')}</span>
      <b className="block font-display text-2xl text-primary">{myWord ? myWord : t('games.undercover.noWord')}</b>
      {!myWord && <span className="text-xs text-muted">{t('games.undercover.noWordHint')}</span>}
      {!alive && <span className="block text-xs text-accent">{t('games.undercover.youAreOut')}</span>}
    </div>
  );

  let main: React.ReactNode = null;

  if (state.phase === 'reveal') {
    const done = state.ready.length;
    main = (
      <div className="space-y-2 text-center">
        <p>{t('games.undercover.revealHint')}</p>
        {alive && (
          <button className={btn} disabled={state.ready.includes(me)} onClick={() => dispatch({ type: 'ready', now: Date.now() })}>
            {state.ready.includes(me) ? t('games.undercover.waitingOthers', { done, total: state.alive.length }) : t('games.undercover.ready')}
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'describe' && speaker) {
    const liveText = live && live.key === turnKey ? live.text : '';
    main = (
      <div className="space-y-2">
        <p className="text-center">
          {mySpeech ? <b className="text-primary">{t('games.undercover.yourTurn')}</b> : <>{t('games.undercover.speaking', { name: nameOf(speaker) })}</>}
        </p>
        {mySpeech ? (
          <div className="space-y-2" key={turnKey}>
            <textarea
              className="h-20 w-full rounded-theme bg-surface-2 p-2"
              value={draft}
              maxLength={120}
              placeholder={t('games.undercover.draftPlaceholder')}
              onChange={(e) => setDraft(e.target.value)}
            />
            {interim && <p className="text-xs italic text-muted">🎤 {interim}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <MicButton onFinal={(x) => x && setDraft((v) => `${v ? `${v} ` : ''}${x}`.slice(0, 120))} onInterim={setInterim} />
              <button className={btn} onClick={() => dispatch({ type: 'hint', text: draft, turn: state.turn, now: Date.now() })}>
                {t('games.undercover.done')}
              </button>
            </div>
          </div>
        ) : (
          <p className="min-h-[3rem] rounded-theme bg-surface-2 p-2 text-sm">{liveText ? `🎤 ${liveText}` : <span className="text-muted">…</span>}</p>
        )}
      </div>
    );
  }

  if (state.phase === 'discuss') {
    main = (
      <div className="space-y-2 text-center">
        <p>{t('games.undercover.discussHint')}</p>
        {alive && (
          <button className={btn} disabled={state.ready.includes(me)} onClick={() => dispatch({ type: 'ready', now: Date.now() })}>
            {state.ready.includes(me) ? t('games.undercover.waitingOthers', { done: state.ready.length, total: state.alive.length }) : t('games.undercover.readyToVote')}
          </button>
        )}
      </div>
    );
  }

  if (state.phase === 'vote') {
    const candidates = (state.revote ?? state.alive).filter((id) => id !== me);
    main = (
      <div className="space-y-2">
        <p className="text-center">{state.revote ? t('games.undercover.revote') : t('games.undercover.voteHint')}</p>
        {alive ? (
          <div className="flex flex-wrap justify-center gap-2">
            {candidates.map((id) => (
              <button
                key={id}
                className={`rounded-theme border-theme px-3 py-2 ${state.votes[me] === id ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface-2'}`}
                onClick={() => dispatch({ type: 'vote', target: id, now: Date.now() })}
              >
                {nameOf(id)}
              </button>
            ))}
          </div>
        ) : null}
        <p className="text-center text-xs text-muted">{t('games.undercover.votesIn', { done: Object.keys(state.votes).length, total: state.alive.length })}</p>
      </div>
    );
  }

  if (state.phase === 'guess' && state.pending) {
    main = <WhiteGuess pending={state.pending} me={me} nameOf={nameOf} onGuess={(text) => dispatch({ type: 'guess', text })} />;
  }

  if (state.phase === 'result') {
    main = (
      <div className="space-y-2 text-center">
        <p className="font-display text-lg text-primary">
          {state.out ? t('games.undercover.out', { name: nameOf(state.out.id), role: roleLabel(state.out.role) }) : t('games.undercover.nobodyOut')}
        </p>
        <ul className="text-sm text-muted">
          {Object.entries(state.lastVotes).map(([v, tg]) => (
            <li key={v}>{nameOf(v)} → {nameOf(tg)}</li>
          ))}
        </ul>
        {isPlayer && <button className={btn} onClick={() => dispatch({ type: 'next', seed: seed(), now: Date.now() })}>{t('games.undercover.nextRound')}</button>}
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted">{t('games.undercover.roundN', { n: state.round })} · {tDyn(`games.undercover.phase_${state.phase}`)}</span>
          {timed && <span className="tabular-nums">{t('games.undercover.timeLeft', { s: left })}</span>}
        </div>
        {card}
        {main}
        {hints}
      </div>
      <aside className="space-y-3">
        <div>
          <h3 className="mb-1 font-display text-sm text-primary">{t('games.draw.scores')}</h3>
          {scores}
        </div>
      </aside>
    </div>
  );
}

function WhiteGuess({ pending, me, nameOf, onGuess }: { pending: string; me: string; nameOf: (id: string) => string; onGuess: (t: string) => void }) {
  const { t } = useT();
  const [text, setText] = useState('');
  if (pending !== me) return <p className="text-center">{t('games.undercover.waitGuess', { name: nameOf(pending) })}</p>;
  return (
    <form
      className="space-y-2 text-center"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onGuess(text);
      }}
    >
      <p>{t('games.undercover.guessHint')}</p>
      <div className="mx-auto flex max-w-xs gap-2">
        <input className="min-w-0 flex-1 rounded-theme bg-surface-2 p-2" value={text} maxLength={30} onChange={(e) => setText(e.target.value)} />
        <button className={btn}>{t('games.draw.guess')}</button>
      </div>
    </form>
  );
}
