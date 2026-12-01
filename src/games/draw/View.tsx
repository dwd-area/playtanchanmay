import { useEffect, useState } from 'react';
import { useT } from '@/i18n';
import type { GameViewProps } from '../types';
import { DrawCanvas } from './DrawCanvas';
import { mask, type DrawAction, type DrawState } from './logic';

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

export function DrawView({ state, me, dispatch, chan, names = {} }: GameViewProps<DrawState, DrawAction>) {
  const { t, tList } = useT();
  const [guess, setGuess] = useState('');
  const [custom, setCustom] = useState('');
  const drawerId = state.players[state.drawer];
  const isDrawer = drawerId === me;
  const isPlayer = state.players.includes(me);
  const nameOf = (id: string) => names[id] ?? '?';
  const now = useNow(state.phase === 'draw');
  const left = Math.max(0, Math.ceil((state.endsAt - now) / 1000));
  const alreadyGuessed = state.guessed.includes(me);

  // The drawer reports time-up; everyone else backs up after a few seconds in case the drawer is gone.
  useEffect(() => {
    if (state.phase !== 'draw' || !isPlayer) return;
    const wait = Math.max(0, state.endsAt - Date.now()) + (isDrawer ? 0 : 3000);
    const id = window.setTimeout(() => dispatch({ type: 'timeup', now: Date.now() }), wait);
    return () => window.clearTimeout(id);
  }, [state.phase, state.turnId, isDrawer, isPlayer]);

  function begin() {
    const words = tList('games.draw.words');
    dispatch({ type: 'begin', word: words[Math.floor(Math.random() * words.length)] ?? 'cat', now: Date.now() });
  }

  function beginCustom(e: React.FormEvent) {
    e.preventDefault();
    const word = custom.trim();
    if (!word) return;
    setCustom('');
    dispatch({ type: 'begin', word, now: Date.now(), custom: true });
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = guess.trim();
    if (!text) return;
    setGuess('');
    dispatch({ type: 'guess', text, now: Date.now() });
  }

  const ranking = [...state.players].sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0));
  const scores = (
    <ol className="space-y-0.5 text-sm">
      {ranking.map((id) => (
        <li key={id} className="flex justify-between gap-2">
          <span>{nameOf(id)}{id === me ? ` ${t('room.you')}` : ''}</span>
          <b>{state.scores[id] ?? 0}</b>
        </li>
      ))}
    </ol>
  );

  if (state.phase === 'end') {
    return (
      <div className="mx-auto max-w-sm space-y-3">
        <h3 className="font-display text-primary">{t('games.draw.final')}</h3>
        {scores}
        {isPlayer && (
          <button className="w-full rounded-theme bg-primary p-2 text-white" onClick={() => dispatch({ type: 'reset' })}>
            {t('games.common.playAgain')}
          </button>
        )}
      </div>
    );
  }

  const header =
    state.phase === 'wait'
      ? isDrawer
        ? t('games.draw.yourTurnToDraw')
        : t('games.draw.waitDrawer', { name: nameOf(drawerId) })
      : state.phase === 'reveal'
        ? t('games.draw.reveal', { word: state.word })
        : isDrawer
          ? t('games.draw.youDraw', { word: state.word })
          : alreadyGuessed
            ? t('games.draw.guessedRight')
            : `${t('games.draw.drawerIs', { name: nameOf(drawerId) })} · ${mask(state.word)}`;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted">{t('games.draw.round', { n: Math.min(state.round, state.rounds), total: state.rounds })}</span>
          <b className="font-display tracking-widest text-primary" aria-live="polite">{header}</b>
          {state.phase === 'draw' && <span className="tabular-nums">{t('games.draw.timeLeft', { s: left })}</span>}
        </div>

        {state.phase === 'wait' ? (
          <div className="flex aspect-[8/5] w-full flex-col items-center justify-center gap-3 rounded-theme border-theme border-primary-soft bg-surface-2 p-4 text-center">
            {isDrawer ? (
              <>
                {state.wordMode !== 'custom' && (
                  <button className="rounded-theme bg-primary px-4 py-2 text-white" onClick={begin}>
                    {t('games.draw.begin')}
                  </button>
                )}
                {state.wordMode === 'choose' && <span className="text-xs text-muted">{t('games.draw.or')}</span>}
                {state.wordMode !== 'random' && (
                <form onSubmit={beginCustom} className="flex w-full max-w-xs gap-2">
                  <input
                    className="min-w-0 flex-1 rounded-theme bg-surface p-2"
                    value={custom}
                    maxLength={30}
                    autoComplete="off"
                    placeholder={t('games.draw.customPlaceholder')}
                    onChange={(e) => setCustom(e.target.value)}
                  />
                  <button className="rounded-theme border-theme border-primary px-3 disabled:opacity-50" disabled={!custom.trim()}>
                    {t('games.draw.beginCustom')}
                  </button>
                </form>
                )}
              </>
            ) : (
              <>
                <p className="text-muted">{t('games.draw.waitDrawer', { name: nameOf(drawerId) })}</p>
                {isPlayer && (
                  <button className="text-sm underline" onClick={() => dispatch({ type: 'skip' })}>
                    {t('games.draw.skip')}
                  </button>
                )}
              </>
            )}
          </div>
        ) : (
          <DrawCanvas chan={chan} canDraw={isDrawer && state.phase === 'draw'} turnId={state.turnId} />
        )}

        {state.phase === 'draw' && isPlayer && !isDrawer && !alreadyGuessed && (
          <form onSubmit={submit} className="flex gap-2">
            <input
              className="flex-1 rounded-theme bg-surface-2 p-2"
              value={guess}
              maxLength={40}
              placeholder={t('games.draw.guessPlaceholder')}
              onChange={(e) => setGuess(e.target.value)}
            />
            <button className="rounded-theme bg-primary px-3 text-white">{t('games.draw.guess')}</button>
          </form>
        )}

        {state.phase === 'reveal' && isPlayer && (
          <button className="rounded-theme bg-primary px-4 py-2 text-white" onClick={() => dispatch({ type: 'next' })}>
            {t('games.draw.next')}
          </button>
        )}
      </div>

      <aside className="space-y-3">
        <div>
          <h3 className="mb-1 font-display text-sm text-primary">{t('games.draw.scores')}</h3>
          {scores}
        </div>
        <ul className="space-y-0.5 text-sm" aria-live="polite">
          {state.feed.map((f, i) => (
            <li key={i} className={f.ok ? 'text-primary' : undefined}>
              {f.ok ? t('games.draw.correctFeed', { name: nameOf(f.id) }) : `${nameOf(f.id)}: ${f.text}`}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
