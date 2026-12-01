import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useRoom } from '@/features/rooms/RoomLayout';
import { ChatPanel } from '@/features/chat/ChatPanel';
import { GameContainer } from '@/games/GameContainer';
import { defaultOptions, GameOptionsForm } from '@/games/GameOptionsForm';
import type { GameOptions } from '@/games/types';
import { RulesButton } from '@/games/RulesButton';
import { getGame } from '@/games/registry';
import { useT } from '@/i18n';

/**
 * Full page for one game: /room/:code/games/:gameId. The hangout scene is not shown here.
 * Extension points for bigger games later: the main column is the game's own View (cards, boards, canvas),
 * the aside holds players and chat, and an AI facilitator panel can sit under the players (see game.aiPersona).
 */
export default function GamePage() {
  const { gameId } = useParams();
  const { t, tDyn } = useT();
  const { room, me, peers, chan, session, pick } = useRoom();
  const game = gameId ? getGame(gameId) : null;
  const [opts, setOpts] = useState<GameOptions | null>(null);
  const back = (
    <Link className="text-sm underline" to={`/room/${room.code}`}>
      ← {t('room.backToRoom')}
    </Link>
  );

  if (!game) {
    return (
      <div className="space-y-3">
        {back}
        <p className="text-muted">{t('room.unknownGame')}</p>
      </div>
    );
  }

  const title = tDyn(`games.${game.id}.name`);
  const active = session?.id === game.id ? session : null;
  const players = active?.seats ?? [];
  const nameOf = (id: string) => peers.find((p) => p.userId === id)?.name ?? '?';
  const absent = players.filter((id) => !peers.some((p) => p.userId === id));
  const enough = game.lobby || peers.length >= game.minPlayers;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {back}
        <h2 className="font-display text-primary">{title}</h2>
        <RulesButton gameId={game.id} />
        {active && (
          <button className="text-sm underline" onClick={() => pick(null)}>
            {t('room.endGame')}
          </button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <main className="min-w-0">
          {!active && (
            <div className="rounded-theme bg-surface p-4">
              <p className="mb-3 text-muted">
                {session ? t('room.otherGameRunning', { game: tDyn(`games.${session.id}.name`) }) : t('room.noGame')}
              </p>
              <div className="mb-3 max-w-sm">
                <GameOptionsForm game={game} value={opts ?? defaultOptions(game)} onChange={setOpts} />
              </div>
              <button
                className="rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50"
                disabled={!enough}
                onClick={() => pick(game.id, opts ?? defaultOptions(game))}
              >
                {t('room.startGame', { game: title })}
              </button>
              {!enough && <p className="mt-2 text-sm text-muted">{t('room.waitingPlayers', { count: game.minPlayers })}</p>}
            </div>
          )}

          {active && (
            <>
              {absent.length > 0 && <p className="mb-2 text-sm text-muted">{t('room.waitingFor', { name: absent.map(nameOf).join(', ') })}</p>}
              <GameContainer key={`${game.id}:${players.join(',')}:${JSON.stringify(active.options ?? {})}`} game={game} options={active.options} me={me.id} chan={chan} peers={peers} players={players} />
            </>
          )}
        </main>

        <aside className="space-y-3 rounded-theme bg-surface p-3">
          {active && (
            <div>
              <h3 className="font-display text-sm text-primary">{t('room.players')}</h3>
              <ul>
                {players.map((id) => (
                  <li key={id} className={absent.includes(id) ? 'text-muted' : undefined}>
                    {absent.includes(id) ? '○' : '●'} {nameOf(id)}
                    {id === me.id ? ` ${t('room.you')}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <ChatPanel roomId={room.id} userId={me.id} chan={chan} peers={peers} />
        </aside>
      </div>
    </div>
  );
}
