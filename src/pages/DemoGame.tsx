import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SettingsBar } from '@/components/common/SettingsBar';
import { getGame } from '@/games/registry';
import { useT } from '@/i18n';

// UI-only game page: you play both seats on one screen, no network. Real games run at /room/:code/games/:id.
export default function DemoGame() {
  const { gameId } = useParams();
  const { t, tDyn } = useT();
  const game = gameId ? getGame(gameId) : null;
  const seats = ['p1', 'p2'];
  const [state, setState] = useState<any>(() => game?.init(seats));

  if (!game) return <p className="p-6 text-muted">{t('room.unknownGame')}</p>;
  const View = game.View;
  const viewer = state?.players?.[state.turn] ?? seats[0];

  return (
    <div className="mx-auto max-w-5xl space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm underline" to="/demo">← {t('room.backToRoom')}</Link>
        <h2 className="font-display text-primary">{tDyn(`games.${game.id}.name`)}</h2>
        <SettingsBar />
      </div>
      <p className="text-xs text-muted">Hot-seat preview: you play both players.</p>
      <div className="rounded-theme bg-surface p-4">
        <View
          state={state}
          me={viewer}
          players={seats}
          dispatch={(a: any) =>
            setState((s: any) => {
              try {
                return game.reduce(s, a, s.players?.[s.turn] ?? viewer);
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
