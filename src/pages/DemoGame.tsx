import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SettingsBar } from '@/components/common/SettingsBar';
import { RulesButton } from '@/games/RulesButton';
import { getGame } from '@/games/registry';
import { useT } from '@/i18n';

// UI-only game page: you play both seats on one screen, no network. Real games run at /room/:code/games/:id.
export default function DemoGame() {
  const { gameId } = useParams();
  const { t, tDyn } = useT();
  const game = gameId ? getGame(gameId) : null;
  const seats = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'].slice(0, Math.max(2, game?.demoSeats ?? game?.minPlayers ?? 2));
  const [state, setState] = useState<any>(() => game?.init(seats));
  const [seat, setSeat] = useState(seats[0]);
  const names = Object.fromEntries(seats.map((id, i) => [id, `Player ${i + 1}`])) as Record<string, string>;

  if (!game) return <p className="p-6 text-muted">{t('room.unknownGame')}</p>;
  const View = game.View;
  // Turn-based games follow the turn; others (like Draw & Guess) let you switch who you are.
  const hasTurn = game?.category === 'board';
  const viewer = hasTurn ? state.players[state.turn] : seat;

  return (
    <div className="mx-auto max-w-5xl space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm underline" to="/demo">← {t('room.backToRoom')}</Link>
        <h2 className="font-display text-primary">{tDyn(`games.${game.id}.name`)}</h2>
        <RulesButton gameId={game.id} />
        <SettingsBar />
      </div>
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
        Hot-seat preview: you play both players.
        {!hasTurn &&
          seats.map((id) => (
            <button
              key={id}
              className={`rounded-theme border-theme px-2 py-1 ${seat === id ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
              onClick={() => setSeat(id)}
            >
              {names[id]}
            </button>
          ))}
      </p>
      <div className="rounded-theme bg-surface p-4">
        <View
          state={state}
          me={viewer}
          players={seats}
          names={names}
          dispatch={(a: any) =>
            setState((s: any) => {
              try {
                return game.reduce(s, a, viewer);
              } catch {
                return s;
              }
            })
          }
        />
      </div>
    </div>
  );
}
