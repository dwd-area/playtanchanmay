import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Chan } from '@/games/useGame';
import { useT } from '@/i18n';
import { useToast } from '@/components/common/Toast';
import { safeGet, safeSet } from '@/lib/storage';
import { askButler } from '@/features/butler/api';
import { fetchAfter, fetchBefore, fetchLatest, sendMessage, type ChatMessage } from './api';

const PAGE = 30;

function mergeById(a: ChatMessage[], b: ChatMessage[]): ChatMessage[] {
  const byId = new Map<number, ChatMessage>();
  for (const m of a) byId.set(m.id, m);
  for (const m of b) byId.set(m.id, m);
  return [...byId.values()].sort((x, y) => x.id - y.id);
}

export interface ButlerEvent {
  thinking?: boolean;
  say?: string;
}

export function ChatPanel({
  roomId,
  userId,
  chan,
  onButler,
}: {
  roomId: string;
  userId: string;
  chan: Chan;
  /** Lets the room scene show the Butler thinking or speaking. */
  onButler?: (e: ButlerEvent) => void;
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

  const scroller = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const stickToBottom = useRef(true);
  const heightBeforePrepend = useRef<number | null>(null);
  const onButlerRef = useRef(onButler);
  onButlerRef.current = onButler;
  const loaded = useRef(false);
  const newestId = useRef(0);
  newestId.current = msgs.length ? msgs[msgs.length - 1].id : newestId.current;

  // First page.
  useEffect(() => {
    let cancelled = false;
    loaded.current = false;
    newestId.current = 0;
    setMsgs([]);
    fetchLatest(roomId, PAGE)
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
  }, [roomId]);

  // A ping carries no content: fetch only what is newer than what we already have.
  const pull = useCallback(() => {
    if (!loaded.current) return;
    fetchAfter(roomId, newestId.current)
      .then((rows) => {
        if (!rows.length) return;
        setMsgs((prev) => mergeById(prev, rows));
        const reply = [...rows].reverse().find((r) => r.kind === 'butler');
        if (reply) onButlerRef.current?.({ say: reply.body });
      })
      .catch(console.error);
  }, [roomId]);

  useEffect(() => chan.on('chat:new', pull), [chan, pull]);

  // Alt+B toggles Butler mode. A one-time hint explains it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setAskMode((v) => !v);
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    if (safeGet('pt-butler-hint') !== '1') {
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
      const rows = await fetchBefore(roomId, msgs[0].id, PAGE);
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
      const row = await sendMessage(roomId, userId, body, askMode ? 'ask' : 'user');
      stickToBottom.current = true;
      setMsgs((prev) => mergeById(prev, [row]));
      chan.send('chat:new', null);
      if (askMode) {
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
    <div className="flex h-96 flex-col">
      <div ref={scroller} onScroll={onScroll} className="flex-1 space-y-1 overflow-y-auto">
        {hasMore && (
          <button className="w-full py-1 text-sm text-muted underline" disabled={loadingOlder} onClick={loadOlder}>
            {t('chat.loadOlder')}
          </button>
        )}
        {!msgs.length && <p className="text-muted">{t('chat.empty')}</p>}
        {msgs.map((m) => (
          <div key={m.id} className={m.kind === 'system' ? 'italic text-muted' : undefined}>
            <b className="text-primary">
              {m.kind === 'butler' ? `🎩 ${t('chat.butler')}` : (m.sender?.display_name ?? '?')}
              {m.kind === 'ask' ? ' 🎩' : ''}
            </b>
            : {m.body}
          </div>
        ))}
        {thinking && <p className="italic text-muted">🎩 {t('chat.butlerThinking')}</p>}
      </div>
      {askMode && (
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
      <form onSubmit={submit} className="mt-2 flex gap-2">
        <input
          className="flex-1 rounded-theme bg-surface-2 p-2"
          value={text}
          maxLength={500}
          ref={inputRef}
          placeholder={askMode ? t('chat.askPlaceholder') : t('chat.placeholder')}
          onChange={(e) => setText(e.target.value)}
        />
        <button
          type="button"
          className={`rounded-theme border-theme px-2 ${askMode ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
          aria-pressed={askMode}
          title={askMode ? t('chat.normalChat') : t('chat.askButler')}
          onClick={() => setAskMode(!askMode)}
        >
          🎩
        </button>
        <button className="rounded-theme bg-primary px-3 text-white" disabled={thinking}>{t('chat.send')}</button>
      </form>
    </div>
  );
}
