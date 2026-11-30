import { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { useT } from '@/i18n';
import { MAX_PER_ROOM, REACTIONS, type CommentRow, type FeedItem, type ReactionSummary } from './api';

export interface GalleryItem {
  id: string;
  userId: string;
  caption: string | null;
  createdAt: string;
  thumbUrl: string;
  reactions: ReactionSummary;
}

export interface GalleryViewProps {
  items: GalleryItem[];
  names: Record<string, string>;
  meId: string;
  isOwner: boolean;
  feed: FeedItem[];
  hasMore: boolean;
  loading: boolean;
  atLimit: boolean;
  /** Number of files currently being uploaded. */
  uploading: number;
  onMore: () => void;
  onUpload: (files: File[], caption: string) => void;
  onDelete: (id: string) => void;
  onReact: (id: string, emoji: string) => void;
  /** Large version of a photo (signed link, or the picture itself in the demo). */
  signFull: (id: string) => Promise<string>;
  comments: {
    list: (id: string) => Promise<CommentRow[]>;
    add: (id: string, text: string) => Promise<CommentRow>;
    remove: (commentId: number) => Promise<void>;
  };
}

/** Pure UI for the photo gallery. The real data comes from GalleryPage; /demo uses it with fake photos. */
export function GalleryView(p: GalleryViewProps) {
  const { t } = useT();
  const fileInput = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const open = p.items.find((i) => i.id === openId) ?? null;
  const nameOf = (id: string) => p.names[id] ?? '?';

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
      <main className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2 rounded-theme bg-surface p-3">
          <input
            className="min-w-0 flex-1 rounded-theme bg-surface-2 p-2"
            value={caption}
            maxLength={140}
            placeholder={t('gallery.captionPlaceholder')}
            onChange={(e) => setCaption(e.target.value)}
          />
          <button
            className="rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50"
            disabled={p.atLimit || p.uploading > 0}
            onClick={() => fileInput.current?.click()}
          >
            📷 {p.uploading > 0 ? t('gallery.uploading', { n: p.uploading }) : t('gallery.upload')}
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = '';
              if (files.length) {
                p.onUpload(files, caption);
                setCaption('');
              }
            }}
          />
          {p.atLimit && <p className="w-full text-sm text-muted">{t('gallery.limit', { n: MAX_PER_ROOM })}</p>}
        </div>

        {!p.loading && p.items.length === 0 && <p className="text-muted">{t('gallery.empty')}</p>}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {p.items.map((i) => {
            const total = Object.values(i.reactions).reduce((n, r) => n + r.count, 0);
            return (
              <button key={i.id} className="group relative aspect-square overflow-hidden rounded-theme bg-surface-2" onClick={() => setOpenId(i.id)} aria-label={i.caption ?? t('gallery.photoBy', { name: nameOf(i.userId) })}>
                {i.thumbUrl && <img src={i.thumbUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
                {total > 0 && <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-xs text-white">❤ {total}</span>}
              </button>
            );
          })}
        </div>

        {p.hasMore && (
          <button className="rounded-theme border-theme border-primary-soft px-4 py-2" disabled={p.loading} onClick={p.onMore}>
            {t('gallery.loadMore')}
          </button>
        )}
      </main>

      <aside className="space-y-2 rounded-theme bg-surface p-3">
        <h3 className="font-display text-sm text-primary">{t('gallery.activity')}</h3>
        {p.feed.length === 0 && <p className="text-sm text-muted">{t('gallery.noActivity')}</p>}
        <ul className="space-y-1 text-sm">
          {p.feed.map((f, i) => (
            <li key={i}>
              {f.kind === 'photo'
                ? t('gallery.feedPhoto', { name: nameOf(f.userId) })
                : t('gallery.feedComment', { name: nameOf(f.userId), text: f.text.length > 50 ? `${f.text.slice(0, 50)}…` : f.text })}
            </li>
          ))}
        </ul>
      </aside>

      {open && <Viewer item={open} {...p} onClose={() => setOpenId(null)} nameOf={nameOf} />}
    </div>
  );
}

function Viewer({
  item, meId, isOwner, onClose, onDelete, onReact, signFull, comments, nameOf,
}: GalleryViewProps & { item: GalleryItem; onClose: () => void; nameOf: (id: string) => string }) {
  const { t } = useT();
  const [url, setUrl] = useState(item.thumbUrl); // show the small one right away, swap when the big one is ready
  const [list, setList] = useState<CommentRow[]>([]);
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const canDelete = item.userId === meId || isOwner;

  useEffect(() => {
    let alive = true;
    signFull(item.id).then((u) => alive && u && setUrl(u)).catch(console.error);
    comments.list(item.id).then((c) => alive && setList(c)).catch(console.error);
    return () => {
      alive = false;
    };
  }, [item.id]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText('');
    try {
      const c = await comments.add(item.id, body);
      setList((l) => [...l, c]);
    } catch {
      setText(body);
    }
  }

  return (
    <Modal title={item.caption ?? t('gallery.photoBy', { name: nameOf(item.userId) })} onClose={onClose}>
      <img src={url} alt={item.caption ?? ''} className="mx-auto max-h-[50vh] w-auto max-w-full rounded-theme" />
      <p className="mt-2 text-sm text-muted">
        {t('gallery.photoBy', { name: nameOf(item.userId) })} · {new Date(item.createdAt).toLocaleString()}
      </p>

      <div className="mt-2 flex flex-wrap gap-2">
        {REACTIONS.map((e) => {
          const r = item.reactions[e];
          return (
            <button
              key={e}
              aria-pressed={!!r?.mine}
              className={`rounded-theme border-theme px-2 py-1 text-sm ${r?.mine ? 'border-primary bg-primary-soft' : 'border-primary-soft'}`}
              onClick={() => onReact(item.id, e)}
            >
              {e} {r?.count ?? 0}
            </button>
          );
        })}
      </div>

      <h4 className="mt-4 font-display text-sm text-primary">{t('gallery.comments')}</h4>
      <ul className="mt-1 space-y-1 text-sm">
        {list.map((c) => (
          <li key={c.id} className="flex justify-between gap-2">
            <span><b className="text-primary">{nameOf(c.user_id)}</b>: {c.body}</span>
            {(c.user_id === meId || isOwner) && (
              <button className="text-xs text-muted underline" onClick={() => comments.remove(c.id).then(() => setList((l) => l.filter((x) => x.id !== c.id))).catch(console.error)}>
                {t('gallery.delete')}
              </button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={send} className="mt-2 flex gap-2">
        <input className="flex-1 rounded-theme bg-surface-2 p-2" value={text} maxLength={300} placeholder={t('gallery.commentPlaceholder')} onChange={(e) => setText(e.target.value)} />
        <button className="rounded-theme bg-primary px-3 text-white">{t('chat.send')}</button>
      </form>

      {canDelete && (
        <div className="mt-4 border-t border-primary-soft pt-3">
          {!confirm ? (
            <button className="rounded-theme border-theme border-accent px-3 py-1 text-sm text-accent" onClick={() => setConfirm(true)}>
              {t('gallery.deletePhoto')}
            </button>
          ) : (
            <div className="flex items-center gap-2 text-sm">
              <span>{t('gallery.deleteConfirm')}</span>
              <button className="rounded-theme bg-accent px-3 py-1 text-white" onClick={() => { onDelete(item.id); onClose(); }}>{t('roomSettings.confirmDelete')}</button>
              <button className="rounded-theme border-theme border-primary-soft px-3 py-1" onClick={() => setConfirm(false)}>{t('roomSettings.cancel')}</button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
