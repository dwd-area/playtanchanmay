import { useT } from '@/i18n';
import type { Peer } from '@/features/rooms/useRoomChannel';
import type { LobbyOp, GameSession } from './lobby';
import type { GameModule } from './types';

interface Props {
  game: GameModule;
  session: GameSession;
  peers: Peer[];
  meId: string;
  onAct: (op: LobbyOp) => void;
}

/** Waiting room shown before every game: who has joined, who is only watching, and a Start button once there are enough. */
export function GameLobby({ game, session, peers, meId, onAct }: Props) {
  const { t, tDyn } = useT();
  const joined = session.lobby ?? [];
  const nameOf = (id: string) => peers.find((p) => p.userId === id)?.name ?? '?';
  const iJoined = joined.includes(meId);
  const waiting = peers.filter((p) => !joined.includes(p.userId));
  const missing = Math.max(0, game.minPlayers - joined.length);
  const full = joined.length >= game.maxPlayers;

  return (
    <div className="mx-auto max-w-md space-y-4 rounded-theme bg-surface p-4">
      <div className="text-center">
        <h3 className="font-display text-primary">{t('gameLobby.title', { game: tDyn(`games.${game.id}.name`) })}</h3>
        <p className="text-sm text-muted">{t('library.players', { min: game.minPlayers, max: game.maxPlayers })}</p>
      </div>

      <div className="rounded-theme bg-surface-2 p-3">
        <h4 className="mb-1 font-display text-sm text-primary">{t('gameLobby.joined', { n: joined.length, max: game.maxPlayers })}</h4>
        {joined.length ? (
          <ol className="list-decimal space-y-0.5 pl-5 text-sm">
            {joined.map((id) => (
              <li key={id}>{nameOf(id)}{id === meId ? ` ${t('room.you')}` : ''}</li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">{t('gameLobby.nobody')}</p>
        )}
      </div>

      {waiting.length > 0 && (
        <p className="text-sm text-muted">
          {t('gameLobby.notJoined')}: {waiting.map((p) => p.name).join(', ')}
        </p>
      )}

      {missing > 0 && <p className="text-center text-sm text-accent">{t('gameLobby.needMore', { n: missing })}</p>}

      <div className="flex gap-2">
        {iJoined ? (
          <>
            <button className="flex-1 rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50" disabled={missing > 0} onClick={() => onAct('start')}>
              {t('room.startGame', { game: tDyn(`games.${game.id}.name`) })}
            </button>
            <button className="rounded-theme border-theme border-primary-soft px-3 py-2" onClick={() => onAct('leave')}>
              {t('gameLobby.leave')}
            </button>
          </>
        ) : (
          <button className="flex-1 rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50" disabled={full} onClick={() => onAct('join')}>
            {full ? t('gameLobby.full') : t('gameLobby.join')}
          </button>
        )}
      </div>
    </div>
  );
}
