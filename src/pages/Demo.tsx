import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/common/Toast';
import { useT } from '@/i18n';
import { useNavigate } from 'react-router-dom';
import { RoomSettingsView } from '@/features/rooms/RoomSettingsView';
import type { MemberRow, RoomRow } from '@/features/rooms/api';
import { GamePicker } from '@/games/GamePicker';
import { GAMES } from '@/games/registry';
import { VibesBar } from '@/features/vibes/VibesBar';
import { SettingsBar } from '@/components/common/SettingsBar';
import { Scene, type ButlerState } from '@/features/hangout/Scene';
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

// Fake chat with a fake Butler: canned replies, no network. Shows the real UI strings and flow.
interface DemoMsg { id: number; who: string; body: string; kind: 'user' | 'ask' | 'butler' }
const REPLIES = {
  en: ['Might I suggest Tic-Tac-Toe? Low stakes, high drama.', 'The plant says you should drink water. So should you.', 'A fine question. I shall pretend to think about it.'],
  vi: ['Xin phép gợi ý Tic-Tac-Toe: ít rủi ro, nhiều kịch tính.', 'Cây bảo bạn nên uống nước. Bạn cũng vậy.', 'Câu hỏi hay. Tôi sẽ giả vờ suy nghĩ một chút.'],
};

const DM_PEERS = [{ id: 'a', name: 'An' }, { id: 'b', name: 'Binh' }];

function DemoChat({ onButler }: { onButler: (e: { thinking?: boolean; say?: string }) => void }) {
  const { t, tDyn, lang } = useT();
  const toast = useToast();
  const [threads, setThreads] = useState<Record<string, DemoMsg[]>>({ room: [{ id: 1, who: 'An', body: 'hi!', kind: 'user' }], a: [], b: [] });
  const [active, setActive] = useState('room');
  const [unread, setUnread] = useState<Record<string, boolean>>({});
  const [text, setText] = useState('');
  const [askMode, setAskMode] = useState(false);
  const [bilingual, setBilingual] = useState(false);
  const [thinking, setThinking] = useState(false);
  const asks = useRef(0);
  const next = useRef(2);
  const activeRef = useRef(active);
  activeRef.current = active;
  const input = useRef<HTMLInputElement>(null);
  const inRoom = active === 'room';

  const push = (thread: string, m: Omit<DemoMsg, 'id'>) =>
    setThreads((th) => ({ ...th, [thread]: [...th[thread], { ...m, id: next.current++ }] }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'b' && activeRef.current === 'room') {
        e.preventDefault();
        setAskMode((v) => !v);
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    toast(t('butler.hint'));
    // Fake incoming private message from An after a few seconds, to show the unread dot.
    const id = window.setTimeout(() => {
      push('a', { who: 'An', body: lang === 'vi' ? 'Này, tí chơi game không?' : 'Hey, game later?', kind: 'user' });
      if (activeRef.current !== 'a') {
        setUnread((u) => ({ ...u, a: true }));
        toast(t('chat.newDm', { name: 'An' }));
      }
    }, 8000);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(id);
    };
  }, []);

  function open(id: string) {
    setActive(id);
    setUnread((u) => ({ ...u, [id]: false }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    const thread = active;
    const ask = askMode && thread === 'room';
    push(thread, { who: 'You', body, kind: ask ? 'ask' : 'user' });
    if (thread !== 'room') return;
    if (!ask) return;
    asks.current++;
    setThinking(true);
    onButler({ thinking: true });
    window.setTimeout(() => {
      setThinking(false);
      onButler({ thinking: false });
      if (asks.current % 4 === 0) return toast(tDyn('butler.errors.cooldown')); // every 4th ask shows the limit message
      const pick = REPLIES[lang][asks.current % 3];
      const other = REPLIES[lang === 'en' ? 'vi' : 'en'][asks.current % 3];
      const reply = bilingual ? `${pick}\n${other}` : pick;
      push('room', { who: 'Butler', body: reply, kind: 'butler' });
      onButler({ say: reply });
    }, 2500);
  }

  const tab = (sel: boolean) =>
    `shrink-0 rounded-theme border-theme px-2 py-1 text-sm ${sel ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface'}`;
  const peerName = DM_PEERS.find((p) => p.id === active)?.name ?? '';

  return (
    <div className="rounded-theme bg-surface p-3">
      <div className="mb-2 flex gap-1 overflow-x-auto" role="tablist">
        <button role="tab" aria-selected={inRoom} className={tab(inRoom)} onClick={() => open('room')}>{t('chat.tabRoom')}</button>
        {DM_PEERS.map((p) => (
          <button key={p.id} role="tab" aria-selected={active === p.id} className={tab(active === p.id)} onClick={() => open(p.id)}>
            {p.name}
            {unread[p.id] && <span aria-label={t('chat.unread')} className="ml-1 text-accent">●</span>}
          </button>
        ))}
      </div>
      {!inRoom && <p className="mb-1 text-xs text-muted">{t('chat.dmNote', { name: peerName })}</p>}
      <div className="flex h-72 flex-col">
        <div className="flex-1 space-y-1 overflow-y-auto">
          {threads[active].map((m) => (
            <div key={m.id} className="whitespace-pre-line">
              <b className="text-primary">{m.kind === 'butler' ? `🎩 ${t('chat.butler')}` : m.who}{m.kind === 'ask' ? ' 🎩' : ''}</b>: {m.body}
            </div>
          ))}
          {inRoom && thinking && <p className="italic text-muted">🎩 {t('chat.butlerThinking')}</p>}
        </div>
        {askMode && inRoom && (
          <label className="mt-1 flex items-center gap-2 text-xs text-muted">
            <input type="checkbox" checked={bilingual} onChange={(e) => setBilingual(e.target.checked)} />
            {t('butler.bilingual')}
          </label>
        )}
        <form onSubmit={submit} className="mt-2 flex gap-2">
          <input ref={input} className="flex-1 rounded-theme bg-surface-2 p-2" value={text} maxLength={500}
            placeholder={askMode && inRoom ? t('chat.askPlaceholder') : t('chat.placeholder')} onChange={(e) => setText(e.target.value)} />
          {inRoom && (
            <button type="button" aria-pressed={askMode} title={t('chat.askButler')}
              className={`rounded-theme border-theme px-2 ${askMode ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
              onClick={() => setAskMode(!askMode)}>🎩</button>
          )}
          <button className="rounded-theme bg-primary px-3 text-white" disabled={thinking && inRoom}>{t('chat.send')}</button>
        </form>
      </div>
    </div>
  );
}

function DemoGameLinks() {
  const nav = useNavigate();
  const { t } = useT();
  return (
    <section className="rounded-theme bg-surface p-3">
      <div className="flex flex-wrap gap-2">
        <GamePicker games={GAMES.filter((g) => g.category !== 'card' && g.category !== 'fortune')} available={2} onSelect={(g) => nav(`/demo/games/${g.id}`)} />
        <GamePicker games={GAMES.filter((g) => g.category === 'card')} icon="🃏" label={t('room.cardGames')} available={4} onSelect={(g) => nav(`/demo/games/${g.id}`)} />
        <GamePicker games={GAMES.filter((g) => g.category === 'fortune')} icon="🔮" label={t('room.fortuneZone')} available={4} onSelect={(g) => nav(`/demo/games/${g.id}`)} />
        <button className="rounded-theme bg-primary px-4 py-2 font-display text-white shadow-theme" onClick={() => nav('/demo/gallery')}>📷 Gallery</button>
        <button className="rounded-theme bg-primary px-4 py-2 font-display text-white shadow-theme" onClick={() => nav('/demo/devil')}>😈 Devil</button>
      </div>
    </section>
  );
}

// Fake room settings: same pop-up as the real room, with local fake data and no backend.
function DemoRoomSettings() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [owner, setOwner] = useState(true);
  const [room, setRoom] = useState<RoomRow>({ id: 'r', code: 'AB12CD', name: "Duc's room", owner_id: 'me', max_players: 6, locked: false, delete_after: null });
  const [members, setMembers] = useState<MemberRow[]>([
    { userId: 'me', name: 'You', joinedAt: '' },
    { userId: 'a', name: 'An', joinedAt: '' },
    { userId: 'b', name: 'Binh', joinedAt: '' },
  ]);
  const meId = owner ? 'me' : 'a';
  const fakeRoom = { ...room, owner_id: 'me' };
  return (
    <section className="flex flex-wrap items-center gap-3 rounded-theme bg-surface p-3">
      <button className="rounded-theme border-theme border-primary-soft px-3 py-2" onClick={() => setOpen(true)}>⚙ Room settings · {room.code}</button>
      <label className="flex items-center gap-1 text-xs text-muted">
        <input type="checkbox" checked={owner} onChange={(e) => setOwner(e.target.checked)} /> Preview as owner
      </label>
      {open && (
        <RoomSettingsView
          room={fakeRoom}
          meId={meId}
          members={members}
          inviteUrl={`${window.location.origin}/join/${room.code}`}
          onClose={() => setOpen(false)}
          onCopy={() => toast('Demo: link copied')}
          onChangeKey={(k) => { setRoom({ ...room, code: k }); toast('Demo: key changed'); }}
          onSave={(p) => { setRoom({ ...room, ...p }); toast('Demo: saved'); }}
          onKick={(id) => { setMembers((m) => m.filter((x) => x.userId !== id)); toast('Demo: removed'); }}
          onLeave={() => { setOpen(false); toast('Demo: left'); }}
          onDelete={() => { setRoom((r) => ({ ...r, delete_after: new Date(Date.now() + 7 * 86_400_000).toISOString() })); toast('Demo: deletion scheduled in 7 days'); }}
          onCancelDelete={() => setRoom((r) => ({ ...r, delete_after: null }))}
        />
      )}
    </section>
  );
}

export default function Demo() {
  const [peers, setPeers] = useState(FAKE);
  const [compact, setCompact] = useState(false);
  const [butler, setButler] = useState<ButlerState>({ say: null, thinking: false });
  const sayTimer = useRef<number>();
  const onButler = (e: { thinking?: boolean; say?: string }) => {
    if (e.thinking !== undefined) setButler((b) => ({ ...b, thinking: e.thinking! }));
    if (e.say !== undefined) {
      setButler((b) => ({ ...b, say: e.say! }));
      window.clearTimeout(sayTimer.current);
      sayTimer.current = window.setTimeout(() => setButler((b) => ({ ...b, say: null })), 10000);
    }
  };
  const move = (zone: ZoneId) => setPeers((ps) => ps.map((p) => (p.userId === 'me' ? { ...p, zone } : p)));
  return (
    <div className="mx-auto max-w-5xl space-y-3 p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-primary">Demo (no backend)</h1>
        <div className="flex items-center gap-2">
          <button className="rounded-theme border-theme border-primary-soft bg-surface px-3 py-1 text-sm" onClick={() => setCompact(!compact)}>
            {compact ? 'Full scene' : 'Game strip'}
          </button>
          <VibesBar />
          <SettingsBar />
        </div>
      </header>
      <Scene peers={peers} meId="me" compact={compact} onMove={move} butler={butler} />
      <DemoGameLinks />
      <DemoRoomSettings />
      <DemoChat onButler={onButler} />
    </div>
  );
}
