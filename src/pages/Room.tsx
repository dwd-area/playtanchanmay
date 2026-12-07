import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRoom } from '@/features/rooms/RoomLayout';
import { ChatPanel, type ButlerEvent } from '@/features/chat/ChatPanel';
import { Scene, type ButlerState } from '@/features/hangout/Scene';
import { randomX, type ZoneId } from '@/features/hangout/zones';
import { GamePicker } from '@/games/GamePicker';
import { GAMES, getGame } from '@/games/registry';
import { useT } from '@/i18n';

/** The hangout: scene, game list, chat. Games themselves live on their own page (/room/:code/games/:id). */
export default function Room() {
  const { t, tDyn } = useT();
  const nav = useNavigate();
  const { room, me, peers, chan, updateMe, session, pick } = useRoom();

  const [butler, setButler] = useState<ButlerState>({ say: null, thinking: false });
  const sayTimer = useRef<number>();
  const onButler = (e: ButlerEvent) => {
    if (e.thinking !== undefined) setButler((b) => ({ ...b, thinking: e.thinking! }));
    if (e.say !== undefined) {
      setButler((b) => ({ ...b, say: e.say! }));
      window.clearTimeout(sayTimer.current);
      sayTimer.current = window.setTimeout(() => setButler((b) => ({ ...b, say: null })), 10000);
    }
  };

  const running = session ? getGame(session.id) : null;
  const gamePath = (id: string) => `/room/${room.code}/games/${id}`;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <main className="min-w-0 space-y-4">
        <Scene peers={peers} meId={me.id} compact={false} butler={butler} onMove={(zone: ZoneId) => updateMe({ zone, x: randomX() })} />

        <section className="flex flex-wrap items-center gap-3 rounded-theme bg-surface p-3">
          <GamePicker
            games={GAMES.filter((g) => g.category !== 'card' && g.category !== 'fortune')}
            runningId={session?.id}
            available={peers.length}
            onSelect={(g, options) => {
              if (session?.id !== g.id) pick(g.id, options);
              nav(gamePath(g.id));
            }}
          />
          <GamePicker
            icon="🃏"
            label={t('room.cardGames')}
            games={GAMES.filter((g) => g.category === 'card')}
            runningId={session?.id}
            available={peers.length}
            onSelect={(g, options) => {
              if (session?.id !== g.id) pick(g.id, options);
              nav(gamePath(g.id));
            }}
          />
          <GamePicker
            icon="🔮"
            label={t('room.fortuneZone')}
            games={GAMES.filter((g) => g.category === 'fortune')}
            runningId={session?.id}
            available={peers.length}
            onSelect={(g, options) => {
              if (session?.id !== g.id) pick(g.id, options);
              nav(gamePath(g.id));
            }}
          />
          <Link className="rounded-theme bg-primary px-4 py-2 font-display text-white shadow-theme" to={`/room/${room.code}/gallery`}>
            📷 {t('room.gallery')}
          </Link>
          {running && session && (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              {session.lobby ? t('gameLobby.waitingFor', { game: tDyn(`games.${running.id}.name`), n: session.lobby.length }) : t('room.gameInProgress', { game: tDyn(`games.${running.id}.name`) })}
              <Link className="rounded-theme border-theme border-primary px-3 py-1" to={gamePath(running.id)}>
                {t('room.openGame')}
              </Link>
            </span>
          )}
        </section>
      </main>

      <aside className="space-y-3 rounded-theme bg-surface p-3">
        <h2 className="font-display text-sm text-primary">{t('room.online', { count: peers.length })}</h2>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-x-2 gap-y-0.5 text-sm">
          {peers.map((p) => (
            <li key={p.userId} className="truncate" title={p.name}>
              ● {p.name}
              {p.userId === me.id ? ` ${t('room.you')}` : ''}
            </li>
          ))}
        </ul>
        <ChatPanel roomId={room.id} userId={me.id} chan={chan} peers={peers} onButler={onButler} />
      </aside>
    </div>
  );
}
