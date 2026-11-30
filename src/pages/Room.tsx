import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useRoom } from '@/features/rooms/RoomLayout';
import { ChatPanel, type ButlerEvent } from '@/features/chat/ChatPanel';
import { Scene, type ButlerState } from '@/features/hangout/Scene';
import { randomX, type ZoneId } from '@/features/hangout/zones';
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

        <section className="rounded-theme bg-surface p-3">
          <h2 className="mb-2 font-display text-sm text-primary">{t('room.games')}</h2>
          {running && session && (
            <p className="mb-3 flex flex-wrap items-center gap-2 text-sm">
              <span>{t('room.gameInProgress', { game: tDyn(`games.${running.id}.name`) })}</span>
              <Link className="rounded-theme bg-primary px-3 py-1 text-white" to={gamePath(running.id)}>
                {t('room.openGame')}
              </Link>
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {GAMES.map((g) => (
              <button
                key={g.id}
                className="rounded-theme border-theme border-primary-soft bg-surface-2 px-3 py-2 text-left disabled:opacity-50"
                disabled={peers.length < g.minPlayers}
                title={peers.length < g.minPlayers ? t('room.waitingPlayers', { count: g.minPlayers }) : undefined}
                onClick={() => {
                  if (session?.id !== g.id) pick(g.id);
                  nav(gamePath(g.id));
                }}
              >
                <b className="block text-primary">{tDyn(`games.${g.id}.name`)}</b>
                <span className="text-xs text-muted">{tDyn(`games.${g.id}.desc`)}</span>
              </button>
            ))}
          </div>
        </section>
      </main>

      <aside className="space-y-3 rounded-theme bg-surface p-3">
        <h2 className="font-display text-sm text-primary">{t('room.online', { count: peers.length })}</h2>
        <ul>
          {peers.map((p) => (
            <li key={p.userId}>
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
