import { useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { useT } from '@/i18n';
import type { GameModule, GameOptions } from './types';
import { defaultOptions, GameOptionsForm } from './GameOptionsForm';
import { RulesButton } from './RulesButton';

interface Props {
  games: GameModule[];
  /** Id of the game currently running in the room, if any. */
  runningId?: string | null;
  /** Number of people who can sit down right now. */
  available: number;
  onSelect: (game: GameModule, options?: GameOptions) => void;
  /** Button text and icon (default: Games). */
  label?: string;
  icon?: string;
}

/** One button that opens a pop-up with every game. Scales to many games (grid, scrolls inside the pop-up). */
export function GamePicker({ games, runningId, available, onSelect, label, icon = '🎮' }: Props) {
  const { t, tDyn } = useT();
  const [open, setOpen] = useState(false);
  const [setup, setSetup] = useState<GameModule | null>(null);
  const [opts, setOpts] = useState<GameOptions>({});

  return (
    <>
      <button className="rounded-theme bg-primary px-4 py-2 font-display text-white shadow-theme" onClick={() => setOpen(true)}>
        {icon} {label ?? t('room.games')}
      </button>
      {open && (
        <Modal title={setup ? tDyn(`games.${setup.id}.name`) : (label ?? t('room.chooseGame'))} onClose={() => { setOpen(false); setSetup(null); }}>
          {setup ? (
            <div className="space-y-4">
              <GameOptionsForm game={setup} value={opts} onChange={setOpts} />
              <div className="flex gap-2">
                <button
                  className="rounded-theme bg-primary px-4 py-2 text-white"
                  onClick={() => {
                    const g = setup;
                    setOpen(false);
                    setSetup(null);
                    onSelect(g, opts);
                  }}
                >
                  {t('room.startGame', { game: tDyn(`games.${setup.id}.name`) })}
                </button>
                <button className="rounded-theme border-theme border-primary-soft px-4 py-2" onClick={() => setSetup(null)}>
                  {t('roomSettings.cancel')}
                </button>
              </div>
            </div>
          ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {games.map((g) => {
              const running = g.id === runningId;
              const blocked = false;
              return (
                <div key={g.id} className="flex flex-col rounded-theme border-theme border-primary-soft bg-surface-2 p-3">
                <button
                  type="button"
                  disabled={blocked}
                  onClick={() => {
                    if (!running && g.options?.length) {
                      setSetup(g);
                      setOpts(defaultOptions(g));
                      return;
                    }
                    setOpen(false);
                    onSelect(g);
                  }}
                  className="flex-1 text-left disabled:opacity-50"
                >
                  <b className="block text-primary">{tDyn(`games.${g.id}.name`)}</b>
                  <span className="block text-sm">{tDyn(`games.${g.id}.desc`)}</span>
                  <span className="mt-1 block text-xs text-muted">
                    {g.open ? t('games.common.everyone') : t('library.players', { min: g.minPlayers, max: g.maxPlayers })} · {t('library.minutes', { n: g.estMinutes })}
                  </span>
                  <span className="mt-2 inline-block text-xs text-primary">
                    {running ? t('room.openGame') : g.open ? t('games.common.enter') : t('gameLobby.open', { game: tDyn(`games.${g.id}.name`) })}
                  </span>
                </button>
                <div className="mt-2"><RulesButton gameId={g.id} /></div>
                </div>
              );
            })}
          </div>
          )}
        </Modal>
      )}
    </>
  );
}
