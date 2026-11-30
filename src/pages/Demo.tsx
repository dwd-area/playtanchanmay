import { useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/common/Toast';
import { useT } from '@/i18n';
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

function DemoChat({ onButler }: { onButler: (e: { thinking?: boolean; say?: string }) => void }) {
  const { t, tDyn, lang } = useT();
  const toast = useToast();
  const [msgs, setMsgs] = useState<DemoMsg[]>([{ id: 1, who: 'An', body: 'hi!', kind: 'user' }]);
  const [text, setText] = useState('');
  const [askMode, setAskMode] = useState(false);
  const [bilingual, setBilingual] = useState(false);
  const [thinking, setThinking] = useState(false);
  const asks = useRef(0);
  const next = useRef(2);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setAskMode((v) => !v);
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    toast(t('butler.hint'));
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    setMsgs((m) => [...m, { id: next.current++, who: 'You', body, kind: askMode ? 'ask' : 'user' }]);
    if (!askMode) return;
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
      setMsgs((m) => [...m, { id: next.current++, who: 'Butler', body: reply, kind: 'butler' }]);
      onButler({ say: reply });
    }, 2500);
  }

  return (
    <div className="flex h-80 flex-col rounded-theme bg-surface p-3">
      <div className="flex-1 space-y-1 overflow-y-auto">
        {msgs.map((m) => (
          <div key={m.id} className="whitespace-pre-line">
            <b className="text-primary">{m.kind === 'butler' ? `🎩 ${t('chat.butler')}` : m.who}{m.kind === 'ask' ? ' 🎩' : ''}</b>: {m.body}
          </div>
        ))}
        {thinking && <p className="italic text-muted">🎩 {t('chat.butlerThinking')}</p>}
      </div>
      {askMode && (
        <label className="mt-1 flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={bilingual} onChange={(e) => setBilingual(e.target.checked)} />
          {t('butler.bilingual')}
        </label>
      )}
      <form onSubmit={submit} className="mt-2 flex gap-2">
        <input ref={input} className="flex-1 rounded-theme bg-surface-2 p-2" value={text} maxLength={500}
          placeholder={askMode ? t('chat.askPlaceholder') : t('chat.placeholder')} onChange={(e) => setText(e.target.value)} />
        <button type="button" aria-pressed={askMode} title={t('chat.askButler')}
          className={`rounded-theme border-theme px-2 ${askMode ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
          onClick={() => setAskMode(!askMode)}>🎩</button>
        <button className="rounded-theme bg-primary px-3 text-white" disabled={thinking}>{t('chat.send')}</button>
      </form>
    </div>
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
      <DemoChat onButler={onButler} />
    </div>
  );
}
