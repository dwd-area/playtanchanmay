import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Chan } from '@/games/useGame';
import { useT } from '@/i18n';
import { useToast } from '@/components/common/Toast';
import { safeGet, safeSet } from '@/lib/storage';
import { MicButton } from '@/features/speech/MicButton';
import { askButler } from '@/features/butler/api';
import type { Peer } from '@/features/rooms/useRoomChannel';
import { fetchAfter, fetchBefore, fetchLatest, fetchRecentDmsToMe, sendMessage, type ChatMessage } from './api';

const PAGE = 30;

export interface ButlerEvent {
  thinking?: boolean;
  say?: string;
}

function mergeById(a: ChatMessage[], b: ChatMessage[]): ChatMessage[] {
  const byId = new Map<number, ChatMessage>();
  for (const m of a) byId.set(m.id, m);
  for (const m of b) byId.set(m.id, m);
  return [...byId.values()].sort((x, y) => x.id - y.id);
}

/** HH:mm today, otherwise "dd/MM HH:mm", in the viewer's local time. */
function clock(iso: string): string {
  const d = new Date(iso);
  const hm = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  if (d.toDateString() === new Date().toDateString()) return hm;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${hm}`;
}

function ChatThread({
  roomId,
  userId,
  chan,
  onButler,
  peerId,
  onSeen,
}: {
  roomId: string;
  userId: string;
  chan: Chan;
  onButler?: (e: ButlerEvent) => void;
  /** null = room chat, otherwise a private thread with this member. */
  peerId: string | null;
  onSeen?: (peerId: string, newestId: number) => void;
}) {
  const { t, tDyn, lang } = useT();
  const toast = useToast();
  const [askMode, setAskMode] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [bilingual, setBilingual] = useState(() => safeGet('pt-butler-bi') === '1');
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');

  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stickToBottom = useRef(true);
  const heightBeforePrepend = useRef<number | null>(null);
  const onButlerRef = useRef(onButler);
  onButlerRef.current = onButler;
  const thread = peerId ? { me: userId, peer: peerId } : null;
  const loaded = useRef(false);
  const newestId = useRef(0);
  newestId.current = msgs.length ? msgs[msgs.length - 1].id : newestId.current;

  // First page.
  useEffect(() => {
    let cancelled = false;
    loaded.current = false;
    newestId.current = 0;
    setMsgs([]);
    fetchLatest(roomId, PAGE, thread)
      .then((rows) => {
        if (cancelled) return;
        loaded.current = true;
        setMsgs(rows);
        setHasMore(rows.length === PAGE);
      })
      .catch(console.error);
    return () => {
      cancelled = true;
    };
  }, [roomId, peerId]);

  // A ping carries no content: fetch only what is newer than what we already have.
  const pull = useCallback(() => {
    if (!loaded.current) return;
    fetchAfter(roomId, newestId.current, 100, thread)
      .then((rows) => {
        if (!rows.length) return;
        setMsgs((prev) => mergeById(prev, rows));
        const reply = [...rows].reverse().find((r) => r.kind === 'butler');
        if (reply) onButlerRef.current?.({ say: reply.body });
      })
      .catch(console.error);
  }, [roomId, peerId]);

  useEffect(
    () =>
      peerId
        ? chan.on('chat:dm', (d: { from: string; to: string }) => d?.from === peerId && d?.to === userId && pull())
        : chan.on('chat:new', pull),
    [chan, pull, peerId, userId]
  );

  // Tell the parent how far I have read (clears the unread dot).
  useEffect(() => {
    if (peerId && msgs.length) onSeen?.(peerId, msgs[msgs.length - 1].id);
  }, [peerId, msgs]);

  // Alt+B toggles Butler mode. A one-time hint explains it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!peerId && e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setAskMode((v) => !v);
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    if (!peerId && safeGet('pt-butler-hint') !== '1') {
      safeSet('pt-butler-hint', '1');
      toast(t('butler.hint'));
    }
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Catch up after the tab was in the background.
  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && pull();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [pull]);

  // Keep the scroll position stable when older messages are prepended, otherwise stick to the bottom.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (heightBeforePrepend.current !== null) {
      el.scrollTop = el.scrollHeight - heightBeforePrepend.current;
      heightBeforePrepend.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [msgs]);

  async function loadOlder() {
    const el = scroller.current;
    if (!el || loadingOlder || !msgs.length) return;
    setLoadingOlder(true);
    try {
      const rows = await fetchBefore(roomId, msgs[0].id, PAGE, thread);
      setHasMore(rows.length === PAGE);
      if (rows.length) {
        heightBeforePrepend.current = el.scrollHeight;
        setMsgs((prev) => mergeById(rows, prev));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingOlder(false);
    }
  }

  function onScroll() {
    const el = scroller.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
    if (el.scrollTop < 40 && hasMore) void loadOlder();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    try {
      const row = await sendMessage(roomId, userId, body, askMode && !peerId ? 'ask' : 'user', peerId);
      stickToBottom.current = true;
      setMsgs((prev) => mergeById(prev, [row]));
      if (peerId) chan.send('chat:dm', { from: userId, to: peerId });
      else chan.send('chat:new', null);
      if (askMode && !peerId) {
        setThinking(true);
        onButlerRef.current?.({ thinking: true });
        try {
          await askButler(row.id, lang, bilingual);
          pull();
          chan.send('chat:new', null); // the reply is already saved; everyone else fetches it
        } catch (err: any) {
          toast(tDyn(`butler.errors.${err?.code ?? 'generic'}`));
        } finally {
          setThinking(false);
          onButlerRef.current?.({ thinking: false });
        }
      }
    } catch {
      setText(body);
    }
  }

  return (
    <div className="flex h-80 flex-col">
      <div ref={scroller} onScroll={onScroll} className="flex-1 space-y-1 overflow-y-auto">
        {hasMore && (
          <button className="w-full py-1 text-sm text-muted underline" disabled={loadingOlder} onClick={loadOlder}>
            {t('chat.loadOlder')}
          </button>
        )}
        {!msgs.length && <p className="text-muted">{t('chat.empty')}</p>}
        {msgs.map((m) => (
          <div key={m.id} className={m.kind === 'system' ? 'italic text-muted' : undefined}>
            <time className="text-xs text-muted" dateTime={m.created_at} title={new Date(m.created_at).toLocaleString()}>
              ({clock(m.created_at)})
            </time>{' '}
            <b className="text-primary">
              {m.kind === 'butler' ? `🎩 ${t('chat.butler')}` : (m.sender?.display_name ?? '?')}
              {m.kind === 'ask' ? ' 🎩' : ''}
            </b>
            : {m.body}
          </div>
        ))}
        {thinking && <p className="italic text-muted">🎩 {t('chat.butlerThinking')}</p>}
      </div>
      {askMode && !peerId && (
        <label className="mt-1 flex items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            checked={bilingual}
            onChange={(e) => {
              setBilingual(e.target.checked);
              safeSet('pt-butler-bi', e.target.checked ? '1' : '0');
            }}
          />
          {t('butler.bilingual')}
        </label>
      )}
      {interim && <p className="mt-1 truncate text-xs italic text-muted">🎤 {interim}</p>}
      <form onSubmit={submit} className="mt-2 flex gap-2">
        <input
          className="flex-1 rounded-theme bg-surface-2 p-2"
          value={text}
          maxLength={500}
          ref={inputRef}
          placeholder={askMode && !peerId ? t('chat.askPlaceholder') : t('chat.placeholder')}
          onChange={(e) => setText(e.target.value)}
        />
        <MicButton
          onFinal={(s) => s && setText((v) => `${v ? `${v} ` : ''}${s}`.slice(0, 500))}
          onInterim={setInterim}
        />
        {!peerId && (
        <button
          type="button"
          className={`rounded-theme border-theme px-2 ${askMode ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
          aria-pressed={askMode}
          title={askMode ? t('chat.normalChat') : t('chat.askButler')}
          onClick={() => setAskMode(!askMode)}
        >
          🎩
        </button>
        )}
        <button className="rounded-theme bg-primary px-3 text-white" disabled={thinking}>{t('chat.send')}</button>
      </form>
    </div>
  );
}

interface PanelProps {
  roomId: string;
  userId: string;
  chan: Chan;
  peers: Peer[];
  /** Lets the room scene show the Butler thinking or speaking. */
  onButler?: (e: ButlerEvent) => void;
}

type ReadMap = Record<string, number>;
const readKey = (roomId: string) => `pt-dmread:${roomId}`;
function loadRead(roomId: string): ReadMap {
  try {
    return JSON.parse(safeGet(readKey(roomId)) ?? '{}') as ReadMap;
  } catch {
    return {};
  }
}

/** Room chat plus one private thread per member, with unread dots. Butler never sees the private threads. */
export function ChatPanel({ roomId, userId, chan, peers, onButler }: PanelProps) {
  const { t } = useT();
  const toast = useToast();
  const [active, setActive] = useState<string | null>(null);
  const [unread, setUnread] = useState<Record<string, boolean>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const activeRef = useRef(active);
  activeRef.current = active;
  const read = useRef<ReadMap>(loadRead(roomId));

  // Work out unread dots once on load from the latest private messages sent to me.
  useEffect(() => {
    read.current = loadRead(roomId);
    fetchRecentDmsToMe(roomId, userId)
      .then((rows) => {
        const u: Record<string, boolean> = {};
        const n: Record<string, string> = {};
        for (const r of rows) {
          if (!r.user_id) continue;
          n[r.user_id] = r.sender?.display_name ?? '?';
          if (r.id > (read.current[r.user_id] ?? 0)) u[r.user_id] = true;
        }
        setUnread(u);
        setNames(n);
      })
      .catch(console.error);
  }, [roomId, userId]);

  // A private-message ping names its recipient; only that person reacts.
  useEffect(
    () =>
      chan.on('chat:dm', (d: { from: string; to: string }) => {
        if (d?.to !== userId || d.from === activeRef.current) return;
        setUnread((u) => (u[d.from] ? u : { ...u, [d.from]: true }));
        const name = peers.find((p) => p.userId === d.from)?.name;
        if (name) toast(t('chat.newDm', { name }));
      }),
    [chan, userId, peers]
  );

  function onSeen(peer: string, newestId: number) {
    if (newestId > (read.current[peer] ?? 0)) {
      read.current = { ...read.current, [peer]: newestId };
      safeSet(readKey(roomId), JSON.stringify(read.current));
    }
    setUnread((u) => (u[peer] ? { ...u, [peer]: false } : u));
  }

  const others = peers.filter((p) => p.userId !== userId);
  const tabIds = [
    ...others.map((p) => p.userId),
    ...Object.keys(unread).filter((id) => unread[id] && !others.some((p) => p.userId === id)),
    ...(active && !others.some((p) => p.userId === active) && !unread[active] ? [active] : []),
  ];
  const nameOf = (id: string) => peers.find((p) => p.userId === id)?.name ?? names[id] ?? '?';
  const tab = (selected: boolean) =>
    `shrink-0 rounded-theme border-theme px-2 py-1 text-sm ${selected ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface'}`;

  return (
    <div>
      <div className="mb-2 flex gap-1 overflow-x-auto" role="tablist">
        <button role="tab" aria-selected={active === null} className={tab(active === null)} onClick={() => setActive(null)}>
          {t('chat.tabRoom')}
        </button>
        {tabIds.map((id) => (
          <button key={id} role="tab" aria-selected={active === id} className={tab(active === id)} onClick={() => setActive(id)}>
            {nameOf(id)}
            {unread[id] && <span aria-label={t('chat.unread')} className="ml-1 text-accent">●</span>}
          </button>
        ))}
      </div>
      {active && <p className="mb-1 text-xs text-muted">{t('chat.dmNote', { name: nameOf(active) })}</p>}
      <ChatThread key={active ?? 'room'} roomId={roomId} userId={userId} chan={chan} onButler={onButler} peerId={active} onSeen={onSeen} />
    </div>
  );
}
