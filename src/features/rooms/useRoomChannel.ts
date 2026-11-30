import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { DEFAULT_ZONE, randomX, type ZoneId } from '@/features/hangout/zones';

/** What each member announces through presence (about 130 bytes, sent only when it changes). */
export interface Peer {
  userId: string;
  name: string;
  avatar: string;
  colorIdx: number;
  zone: ZoneId;
  /** Spawn position in the hangout scene (% of width). Walking itself is simulated locally. */
  x: number;
  joinedAt: number;
}

export interface Me {
  id: string;
  name: string;
  avatar: string;
  colorIdx: number;
}

type Handler = (payload: any, from: string) => void;

export function useRoomChannel(roomId: string, me: Me) {
  const [peers, setPeers] = useState<Peer[]>([]);
  const [status, setStatus] = useState<'connecting' | 'online' | 'offline'>('connecting');
  const chRef = useRef<RealtimeChannel | null>(null);
  const handlers = useRef(new Map<string, Set<Handler>>());
  const presence = useRef<Peer>({
    userId: me.id,
    name: me.name,
    avatar: me.avatar,
    colorIdx: me.colorIdx,
    zone: DEFAULT_ZONE,
    x: randomX(),
    joinedAt: Date.now(),
  });

  useEffect(() => {
    presence.current = { ...presence.current, userId: me.id, name: me.name, avatar: me.avatar, colorIdx: me.colorIdx };

    const ch = supabase.channel(`room:${roomId}`, {
      config: { private: true, presence: { key: me.id }, broadcast: { self: false, ack: false } },
    });

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<Peer>();
      setPeers(
        Object.values(state)
          .map((arr) => arr[0] as Peer)
          .sort((a, b) => a.joinedAt - b.joinedAt || a.userId.localeCompare(b.userId))
      );
    });

    ch.on('broadcast', { event: '*' }, ({ event, payload }) => {
      handlers.current.get(event)?.forEach((h) => h(payload.data, payload.from));
    });

    ch.subscribe(async (s) => {
      if (s === 'SUBSCRIBED') {
        setStatus('online');
        await ch.track(presence.current); // also re-announces after a reconnect
      } else if (s === 'CLOSED' || s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') {
        setStatus('offline');
      }
    });

    chRef.current = ch;
    return () => {
      supabase.removeChannel(ch);
      chRef.current = null;
    };
  }, [roomId, me.id, me.name, me.avatar, me.colorIdx]);

  const send = useCallback(
    (event: string, data: unknown) => {
      chRef.current?.send({ type: 'broadcast', event, payload: { data, from: me.id } });
    },
    [me.id]
  );

  const on = useCallback((event: string, h: Handler) => {
    if (!handlers.current.has(event)) handlers.current.set(event, new Set());
    handlers.current.get(event)!.add(h);
    return () => {
      handlers.current.get(event)?.delete(h);
    };
  }, []);

  /** Update my own presence (e.g. move to another zone). Other fields, including joinedAt, stay as they were. */
  const updateMe = useCallback((patch: Partial<Pick<Peer, 'zone' | 'x'>>) => {
    presence.current = { ...presence.current, ...patch };
    void chRef.current?.track(presence.current);
  }, []);

  return { peers, status, send, on, updateMe };
}
