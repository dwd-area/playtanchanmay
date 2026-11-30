import { useState } from 'react';
import { SettingsBar } from '@/components/common/SettingsBar';
import { Scene } from '@/features/hangout/Scene';
import type { Peer } from '@/features/rooms/useRoomChannel';
import type { ZoneId } from '@/features/hangout/zones';

// UI-only preview: fake people, no Supabase, no network. Open /demo.
const NOW = Date.now();
const FAKE: Peer[] = [
  { userId: 'me', name: 'You', avatar: 'cat', colorIdx: 0, zone: 'play', x: 30, joinedAt: NOW },
  { userId: 'a', name: 'An', avatar: 'fox', colorIdx: 1, zone: 'study', x: 55, joinedAt: NOW + 1 },
  { userId: 'b', name: 'Binh', avatar: 'panda', colorIdx: 2, zone: 'play', x: 70, joinedAt: NOW + 2 },
  { userId: 'c', name: 'Chi', avatar: 'frog', colorIdx: 3, zone: 'study', x: 25, joinedAt: NOW + 3 },
];

export default function Demo() {
  const [peers, setPeers] = useState(FAKE);
  const [compact, setCompact] = useState(false);
  const move = (zone: ZoneId) => setPeers((ps) => ps.map((p) => (p.userId === 'me' ? { ...p, zone } : p)));
  return (
    <div className="mx-auto max-w-5xl space-y-3 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-primary">Demo (no backend)</h1>
        <div className="flex items-center gap-2">
          <button className="rounded-theme border-theme border-primary-soft bg-surface px-3 py-1 text-sm" onClick={() => setCompact(!compact)}>
            {compact ? 'Full scene' : 'Game strip'}
          </button>
          <SettingsBar />
        </div>
      </header>
      <Scene peers={peers} meId="me" compact={compact} onMove={move} />
    </div>
  );
}
