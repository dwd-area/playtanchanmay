import { useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { useT } from '@/i18n';
import type { GameModule } from './types';

interface Props {
  games: GameModule[];
  /** Id of the game currently running in the room, if any. */
  runningId?: string | null;
  /** Number of people who can sit down right now. */
  available: number;
  onSelect: (game: GameModule) => void;
}

/** One button that opens a pop-up with every game. Scales to many games (grid, scrolls inside the pop-up). */
export function GamePicker({ games, runningId, available, onSelect }: Props) {
  const { t, tDyn } = useT();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button className="rounded-theme bg-primary px-4 py-2 font-display text-white shadow-theme" onClick={() => setOpen(true)}>
        🎮 {t('room.games')}
      </button>
      {open && (
        <Modal title={t('room.chooseGame')} onClose={() => setOpen(false)}>
          <div className="grid gap-3 sm:grid-cols-2">
            {games.map((g) => {
              const running = g.id === runningId;
              const blocked = !running && available < g.minPlayers;
              return (
                <button
                  key={g.id}
                  disabled={blocked}
                  onClick={() => {
                    setOpen(false);
                    onSelect(g);
                  }}
                  className="rounded-theme border-theme border-primary-soft bg-surface-2 p-3 text-left disabled:opacity-50"
                >
                  <b className="block text-primary">{tDyn(`games.${g.id}.name`)}</b>
                  <span className="block text-sm">{tDyn(`games.${g.id}.desc`)}</span>
                  <span className="mt-1 block text-xs text-muted">
                    {t('library.players', { min: g.minPlayers, max: g.maxPlayers })} · {t('library.minutes', { n: g.estMinutes })}
                  </span>
                  <span className="mt-2 inline-block text-xs text-primary">
                    {running ? t('room.openGame') : blocked ? t('room.waitingPlayers', { count: g.minPlayers }) : t('room.startGame', { game: tDyn(`games.${g.id}.name`) })}
                  </span>
                </button>
              );
            })}
          </div>
        </Modal>
      )}
    </>
  );
}
