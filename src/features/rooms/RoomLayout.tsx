import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { GameOptions } from '@/games/types';
import { applyLobby, openLobby, openTable, pruneLobby, type GameSession, type LobbyOp } from '@/games/lobby';
import { Outlet, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { amIMember, joinRoom, type RoomRow } from '@/features/rooms/api';
import { RoomSettings } from '@/features/rooms/RoomSettings';
import { useSession } from '@/features/auth/useSession';
import { useRoomChannel, type Me, type Peer } from '@/features/rooms/useRoomChannel';
import { getGame } from '@/games/registry';
import type { Chan } from '@/games/useGame';
import { AvatarEditor } from '@/features/avatar/AvatarEditor';
import { VibesBar } from '@/features/vibes/VibesBar';
import { SettingsBar } from '@/components/common/SettingsBar';
import { useToast } from '@/components/common/Toast';
import { useT } from '@/i18n';

export type { GameSession };

interface RoomCtx {
  room: RoomRow;
  me: Me;
  peers: Peer[];
  chan: Chan;
  updateMe: ReturnType<typeof useRoomChannel>['updateMe'];
  session: GameSession | null;
  /** Open a lobby for a game (you are the first to join) or end the running game with null. */
  pick: (gameId: string | null, options?: GameOptions) => void;
  /** Join or leave the lobby, or start the game once enough people have joined. */
  lobbyAct: (op: LobbyOp) => void;
}

const Ctx = createContext<RoomCtx>(null as never);
export const useRoom = () => useContext(Ctx);

/**
 * Wraps every page of a room (hangout and games). The realtime channel, presence, toasts and music live here,
 * so moving between the hangout and a game page does not disconnect anyone or stop the music.
 */
export default function RoomLayout() {
  const { code } = useParams();
  const { user } = useSession();
  const { t, tDyn } = useT();
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setRoom(null);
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
  return <RoomShell room={room} me={me} onAvatar={(avatar) => setMe({ ...me, avatar })} />;
}

function RoomShell({ room: initialRoom, me, onAvatar }: { room: RoomRow; me: Me; onAvatar: (avatar: string) => void }) {
  const nav = useNavigate();
  const [room, setRoomState] = useState(initialRoom);
  const [showSettings, setShowSettings] = useState(false);
  const [showAvatar, setShowAvatar] = useState(false);
  const { t, tDyn } = useT();
  const toast = useToast();
  const { peers, status, send, on, updateMe } = useRoomChannel(room.id, me);
  const chan = useMemo(() => ({ send, on }), [send, on]);
  const [session, setSession] = useState<GameSession | null>(null);
  const sessionRef = useRef<GameSession | null>(null);
  sessionRef.current = session;
  const hostId = peers[0]?.userId;

  // Everyone follows the session the host announces.
  const lastGame = useRef<string | null>(null);
  useEffect(
    () =>
      on('room:game', (s: GameSession | null) => {
        setSession(s);
        if (s && s.id !== lastGame.current) toast(t('room.gameStarted', { game: tDyn(`games.${s.id}.name`) }));
        lastGame.current = s?.id ?? null;
      }),
    [on]
  );

  // The host re-announces the current game so late joiners and reconnects catch up.
  useEffect(() => {
    if (hostId === me.id) send('room:game', session);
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

  // The owner can change the room key: keep this page's address in step (no reload, nobody disconnects).
  useEffect(() => {
    if (room.code === initialRoom.code) return;
    window.history.replaceState(window.history.state, '', window.location.pathname.replace(/\/room\/[^/]+/, `/room/${room.code}`));
  }, [room.code]);

  // Settings changes, removal and deletion arrive as content-free pings; each client re-checks the database.
  useEffect(
    () =>
      on('room:settings', () => {
        void supabase.from('rooms').select('*').eq('id', room.id).maybeSingle().then(({ data }) => data && setRoomState(data as RoomRow));
      }),
    [on, room.id]
  );
  useEffect(
    () =>
      on('room:kick', (m: { userId: string }) => {
        if (m?.userId !== me.id) return;
        void amIMember(room.id, me.id).then((still) => {
          if (still) return;
          toast(t('roomSettings.kicked'));
          nav('/lobby');
        });
      }),
    [on, room.id, me.id]
  );
  useEffect(
    () =>
      on('room:closed', () => {
        void supabase.from('rooms').select('id').eq('id', room.id).maybeSingle().then(({ data }) => {
          if (data) return;
          toast(t('roomSettings.closed'));
          nav('/lobby');
        });
      }),
    [on, room.id]
  );

  const pick = (id: string | null, options?: GameOptions) => {
    const g = id ? getGame(id) : null;
    const next = id && g ? (g.open ? openTable(g, options) : openLobby(g, me.id, options)) : null;
    lastGame.current = next?.id ?? null;
    sessionRef.current = next;
    setSession(next);
    send('room:game', next);
  };

  // The host applies lobby changes (join/leave/start) one at a time and announces the result, so nobody overwrites anybody.
  const apply = (op: LobbyOp, userId: string) => {
    const cur = sessionRef.current;
    const g = cur ? getGame(cur.id) : null;
    if (!cur || !g) return;
    const next = applyLobby(cur, op, userId, g);
    if (next === cur) return;
    sessionRef.current = next;
    setSession(next);
    send('room:game', next);
  };
  useEffect(() => on('room:lobby', (d: { op: LobbyOp }, from: string) => hostId === me.id && apply(d?.op, from)), [on, hostId, me.id]);
  const lobbyAct = (op: LobbyOp) => (hostId === me.id ? apply(op, me.id) : send('room:lobby', { op }));

  // Someone in the lobby left the room: take them out after a short grace period.
  const presentIds = peers.map((p) => p.userId).join(',');
  useEffect(() => {
    if (hostId !== me.id || !session?.lobby) return;
    const id = window.setTimeout(() => {
      const cur = sessionRef.current;
      if (!cur?.lobby) return;
      const next = pruneLobby(cur, presentIds.split(','));
      if (next === cur) return;
      sessionRef.current = next;
      setSession(next);
      send('room:game', next);
    }, 5000);
    return () => window.clearTimeout(id);
  }, [hostId, me.id, session, presentIds]);

  const value = useMemo<RoomCtx>(() => ({ room, me, peers, chan, updateMe, session, pick, lobbyAct }), [room, me, peers, chan, updateMe, session]);

  return (
    <Ctx.Provider value={value}>
      <div className="min-h-screen p-4">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-primary">
            {room.name} <small className="text-muted">({t(`room.status.${status}` as 'room.status.online')})</small>
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="rounded-theme border-theme border-primary-soft bg-surface px-3 py-1 text-sm"
              onClick={() => setShowSettings(true)}
            >
              ⚙ {t('roomSettings.title')} · {room.code}
            </button>
            <button
              className="rounded-theme border-theme border-primary-soft bg-surface px-3 py-1 text-sm"
              onClick={() => setShowAvatar(true)}
            >
              🙂 {t('avatarEditor.open')}
            </button>
            <VibesBar />
            <SettingsBar />
          </div>
        </header>
        {room.delete_after && (
          <p className="mb-3 rounded-theme border-theme border-accent bg-surface p-2 text-sm text-accent">
            {t('room.deleteBanner', { date: new Date(room.delete_after).toLocaleString() })}
          </p>
        )}
        <Outlet />
        {showAvatar && (
          <AvatarEditor userId={me.id} avatar={me.avatar} colorIdx={me.colorIdx} onChange={onAvatar} onClose={() => setShowAvatar(false)} />
        )}
        {showSettings && (
          <RoomSettings room={room} meId={me.id} chan={chan} onRoomChange={setRoomState} onClose={() => setShowSettings(false)} />
        )}
      </div>
    </Ctx.Provider>
  );
}
