import { useT } from '@/i18n';
import type { GameViewProps } from '../types';
import { COLS, ROWS, type C4Action, type C4State } from './logic';

export function Connect4View({ state, me, dispatch }: GameViewProps<C4State, C4Action>) {
  const { t } = useT();
  const seat = state.players.indexOf(me);
  const myTurn = seat === state.turn && !state.winner;
  const colFull = (c: number) => state.board[c] !== null;

  const status = state.winner
    ? state.winner === 'draw'
      ? t('games.common.draw')
      : state.winner === me
        ? t('games.common.win')
        : seat === -1
          ? t('games.common.gameOver')
          : t('games.common.lose')
    : seat === -1
      ? t('games.common.spectating')
      : myTurn
        ? t('games.common.yourTurn')
        : t('games.common.opponentTurn');

  return (
    <div className="mx-auto w-full max-w-md">
      <p className="mb-2 text-center text-sm text-muted" aria-live="polite">{status}</p>
      <div className="grid gap-1 rounded-theme bg-primary-soft p-2" style={{ gridTemplateColumns: `repeat(${COLS}, minmax(0, 1fr))` }}>
        {Array.from({ length: COLS * ROWS }, (_, i) => {
          const col = i % COLS;
          const disc = state.board[i];
          const win = state.line.includes(i);
          return (
            <button
              key={i}
              aria-label={`${col + 1}`}
              disabled={!myTurn || colFull(col)}
              onClick={() => dispatch({ type: 'drop', col })}
              className="aspect-square rounded-full bg-surface p-[12%] disabled:cursor-default"
            >
              {disc !== null && (
                <span
                  className={`block h-full w-full rounded-full ${win ? 'ring-4 ring-text' : ''}`}
                  style={{ background: disc === 0 ? 'var(--primary)' : 'var(--accent)' }}
                />
              )}
            </button>
          );
        })}
      </div>
      {state.winner && seat !== -1 && (
        <button className="mt-3 w-full rounded-theme bg-primary p-2 text-white" onClick={() => dispatch({ type: 'reset' })}>
          {t('games.common.playAgain')}
        </button>
      )}
    </div>
  );
}
