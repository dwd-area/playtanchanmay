import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { joinRoom } from '@/features/rooms/api';
import { useSession } from '@/features/auth/useSession';
import { useRoomChannel, type Me } from '@/features/rooms/useRoomChannel';
import { ChatPanel, type ButlerEvent } from '@/features/chat/ChatPanel';
import { Scene, type ButlerState } from '@/features/hangout/Scene';
import { randomX, type ZoneId } from '@/features/hangout/zones';
import { GameContainer } from '@/games/GameContainer';
import { GAMES, getGame } from '@/games/registry';
import { VibesBar } from '@/features/vibes/VibesBar';
import { SettingsBar } from '@/components/common/SettingsBar';
import { useToast } from '@/components/common/Toast';
import { useT } from '@/i18n';

export default function Room() {
  const { code } = useParams();
  const { user } = useSession();
  const { t, tDyn } = useT();
  const [room, setRoom] = useState<{ id: string; name: string; code: string } | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    joinRoom(code!).then(setRoom).catch((e) => setError(e.message));
    supabase
      .from('profiles')
      .select('display_name, avatar, color_idx')
      .eq('id', user.id)
      .single()
      .then(({ data }) =>
        setMe({ id: user.id, name: data?.display_name ?? 'Guest', avatar: data?.avatar ?? 'cat', colorIdx: data?.color_idx ?? 0 })
      );
  }, [code, user?.id]);

  if (error) {
    const key = `errors.${error}`;
    const msg = tDyn(key);
    return <p className="p-6">{msg === key ? t('errors.generic') : msg}</p>;
  }
  if (!room || !me) return <p className="p-6 text-muted">{t('room.loading')}</p>;
  return <RoomInner room={room} me={me} />;
}

function RoomInner({ room, me }: { room: { id: string; name: string; code: string }; me: Me }) {
  const { t, tDyn } = useT();
  const toast = useToast();
  const { peers, status, send, on, updateMe } = useRoomChannel(room.id, me);
  const chan = useMemo(() => ({ send, on }), [send, on]);
  const [gameId, setGameId] = useState<string | null>(null);
  const hostId = peers[0]?.userId;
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
  useEffect(() => () => window.clearTimeout(sayTimer.current), []);

  useEffect(() => on('room:game', (id: string | null) => setGameId(id)), [on]);

  // The host re-announces the current game so late joiners and reconnects catch up.
  useEffect(() => {
    if (hostId === me.id) send('room:game', gameId);
  }, [hostId, peers.length]);

  // Join/leave toasts from presence changes. No database writes. The first non-empty sync is the baseline.
  const known = useRef<Map<string, string> | null>(null);
  useEffect(() => {
    if (peers.length === 0) return;
    const now = new Map(peers.map((p) => [p.userId, p.name]));
    const prev = known.current;
    known.current = now;
    if (!prev) return;
    for (const [id, name] of now) if (!prev.has(id)) toast(t('room.joined', { name }));
    for (const [id, name] of prev) if (!now.has(id)) toast(t('room.left', { name }));
  }, [peers]);

  const pick = (id: string | null) => {
    setGameId(id);
    send('room:game', id);
  };

  const game = gameId ? getGame(gameId) : null;
  const players = peers.map((p) => p.userId).slice(0, game?.maxPlayers ?? 10);
  const ready = !!game && players.length >= game.minPlayers;

  return (
    <div className="grid min-h-screen gap-4 p-4 lg:grid-cols-[1fr_320px]">
      <main className="min-w-0">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-primary">
            {room.name} <small className="text-muted">({t(`room.status.${status}` as 'room.status.online')})</small>
          </h1>
          <div className="flex items-center gap-2">
            <button
              className="rounded-theme border-theme border-primary-soft bg-surface px-3 py-1 text-sm"
              onClick={() => {
                void navigator.clipboard?.writeText(room.code).catch(() => {});
                toast(t('room.codeCopied'));
              }}
            >
              {t('room.copyCode')} · {room.code}
            </button>
            <VibesBar />
            <SettingsBar />
          </div>
        </header>

        <Scene
          peers={peers}
          meId={me.id}
          compact={ready}
          butler={butler}
          onMove={(zone: ZoneId) => updateMe({ zone, x: randomX() })}
        />

        {!game &&
          GAMES.map((g) => (
            <button
              key={g.id}
              className="mr-2 mt-4 rounded-theme bg-primary px-4 py-2 text-white"
              onClick={() => pick(g.id)}
            >
              {t('room.startGame', { game: tDyn(`games.${g.id}.name`) })}
            </button>
          ))}

        {game && !ready && <p className="mt-4 text-muted">{t('room.waitingPlayers', { count: game.minPlayers })}</p>}

        {game && ready && (
          <>
            <GameContainer key={players.join(',')} game={game} me={me.id} chan={chan} peers={peers} players={players} />
            <button className="mt-3 text-sm underline" onClick={() => pick(null)}>
              {t('room.backToRoom')}
            </button>
          </>
        )}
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
