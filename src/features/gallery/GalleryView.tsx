import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { useT } from '@/i18n';
import { MAX_ALBUMS, MAX_PER_ROOM, REACTIONS, type CommentRow, type FeedItem, type ReactionSummary } from './api';

// Loaded only when someone opens the camera, so the gallery stays light.
const CameraModal = lazy(() => import('../camera/CameraModal'));
const ChibiMaker = lazy(() => import('./ChibiMaker').then((m) => ({ default: m.ChibiMaker })));

export interface GalleryItem {
  id: string;
  userId: string;
  caption: string | null;
  createdAt: string;
  thumbUrl: string;
  reactions: ReactionSummary;
  albumIds: string[];
  /** User ids tagged in the photo. */
  tags: string[];
}
export type GalleryFilter = { kind: 'all' } | { kind: 'album'; id: string } | { kind: 'person'; id: string };
export interface AlbumChip {
  id: string;
  name: string;
  count: number;
  canDelete: boolean;
}
export interface MemberChip {
  id: string;
  name: string;
}

export interface GalleryViewProps {
  /** The photos to show now (already filtered and paged by the page). */
  items: GalleryItem[];
  filteredCount: number;
  filter: GalleryFilter;
  onFilter: (f: GalleryFilter) => void;
  albums: AlbumChip[];
  members: MemberChip[];
  names: Record<string, string>;
  meId: string;
  isOwner: boolean;
  feed: FeedItem[];
  hasMore: boolean;
  loading: boolean;
  atLimit: boolean;
  /** Shows the chibi maker button. Off in the demo, which has no server to draw with. */
  chibi?: boolean;
  /** Number of files currently being uploaded. */
  uploading: number;
  daily: { item: GalleryItem } | null;
  downloading: { done: number; total: number } | null;
  onMore: () => void;
  onUpload: (files: File[], caption: string) => void;
  onDelete: (id: string) => void;
  onReact: (id: string, emoji: string) => void;
  onCreateAlbum: (name: string) => void;
  onDeleteAlbum: (id: string) => void;
  onToggleAlbum: (imageId: string, albumId: string) => void;
  onToggleTag: (imageId: string, userId: string) => void;
  /** Ids of every photo in the current filter (not only the ones on screen). */
  onSelectAll: () => Promise<string[]>;
  onDownload: (ids: string[]) => void;
  /** Large version of a photo (signed link, or the picture itself in the demo). */
  signFull: (id: string) => Promise<string>;
  comments: {
    list: (id: string) => Promise<CommentRow[]>;
    add: (id: string, text: string) => Promise<CommentRow>;
    remove: (commentId: number) => Promise<void>;
  };
}

const chip = (on: boolean) =>
  `shrink-0 rounded-theme border-theme px-3 py-1 text-sm ${on ? 'border-primary bg-primary-soft' : 'border-primary-soft bg-surface'}`;

/** Pure UI for the photo gallery. The real data comes from GalleryPage; /demo uses it with fake photos. */
export function GalleryView(p: GalleryViewProps) {
  const { t } = useT();
  const fileInput = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState('');
  const [camera, setCamera] = useState(false);
  const [chibiOpen, setChibiOpen] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [newAlbum, setNewAlbum] = useState<string | null>(null);
  const [confirmAlbum, setConfirmAlbum] = useState(false);
  const nameOf = (id: string) => p.names[id] ?? '?';
  const open = p.items.find((i) => i.id === openId) ?? (p.daily?.item.id === openId ? p.daily.item : null);
  const f = p.filter;
  const album = f.kind === 'album' ? p.albums.find((a) => a.id === f.id) : undefined;
  const busyDownload = !!p.downloading;

  useEffect(() => setConfirmAlbum(false), [p.filter]);

  function toggleSelect(id: string) {
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  }
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
      <main className="min-w-0 space-y-3">
        {/* Upload */}
        <div className="flex flex-wrap items-center gap-2 rounded-theme bg-surface p-3">
          <input
            className="min-w-0 flex-1 rounded-theme bg-surface-2 p-2"
            value={caption}
            maxLength={140}
            placeholder={t('gallery.captionPlaceholder')}
            onChange={(e) => setCaption(e.target.value)}
          />
          <button className="rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50" disabled={p.atLimit || p.uploading > 0} onClick={() => fileInput.current?.click()}>
            📷 {p.uploading > 0 ? t('gallery.uploading', { n: p.uploading }) : t('gallery.upload')}
          </button>
          <button className="rounded-theme border-theme border-primary-soft px-4 py-2 disabled:opacity-50" disabled={p.atLimit || p.uploading > 0} onClick={() => setCamera(true)}>
            📸 {t('gallery.camera')}
          </button>
          {p.chibi && (
            <button className="rounded-theme border-theme border-primary-soft px-4 py-2 disabled:opacity-50" disabled={p.atLimit || p.uploading > 0} onClick={() => setChibiOpen(true)}>
              🎨 {t('gallery.chibi')}
            </button>
          )}
          {chibiOpen && (
            <Suspense fallback={null}>
              <ChibiMaker
                onClose={() => setChibiOpen(false)}
                onDone={(file) => {
                  p.onUpload([file], caption || t('gallery.chibiCaption'));
                  setCaption('');
                }}
              />
            </Suspense>
          )}
          {camera && (
            <Suspense fallback={null}>
              <CameraModal
                onClose={() => setCamera(false)}
                onUse={(file) => {
                  p.onUpload([file], caption);
                  setCaption('');
                }}
              />
            </Suspense>
          )}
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

        {/* Photo of the day */}
        {p.daily && p.filter.kind === 'all' && (
          <button className="flex w-full items-center gap-3 rounded-theme border-theme border-primary bg-surface p-2 text-left shadow-theme" onClick={() => setOpenId(p.daily!.item.id)}>
            {p.daily.item.thumbUrl && <img src={p.daily.item.thumbUrl} alt="" className="h-20 w-20 shrink-0 rounded-theme object-cover" />}
            <span className="min-w-0">
              <b className="block font-display text-sm text-primary">🌟 {t('gallery.dailyTitle')}</b>
              <span className="block truncate">{p.daily.item.caption ?? t('gallery.photoBy', { name: nameOf(p.daily.item.userId) })}</span>
              <span className="text-xs text-muted">{t('gallery.dailyAuto')}</span>
            </span>
          </button>
        )}

        {/* Filters: all, albums, people */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 gap-2 overflow-x-auto pb-1" role="tablist" aria-label={t('gallery.albums')}>
            <button role="tab" aria-selected={p.filter.kind === 'all'} className={chip(p.filter.kind === 'all')} onClick={() => p.onFilter({ kind: 'all' })}>
              {t('gallery.all')}
            </button>
            {p.albums.map((a) => (
              <button key={a.id} role="tab" aria-selected={p.filter.kind === 'album' && p.filter.id === a.id} className={chip(p.filter.kind === 'album' && p.filter.id === a.id)} onClick={() => p.onFilter({ kind: 'album', id: a.id })}>
                📁 {a.name} · {a.count}
              </button>
            ))}
            {p.albums.length < MAX_ALBUMS && newAlbum === null && (
              <button className={chip(false)} onClick={() => setNewAlbum('')}>＋ {t('gallery.newAlbum')}</button>
            )}
          </div>
          <select
            className="rounded-theme border-theme border-primary-soft bg-surface px-2 py-1 text-sm"
            aria-label={t('gallery.people')}
            value={p.filter.kind === 'person' ? p.filter.id : ''}
            onChange={(e) => p.onFilter(e.target.value ? { kind: 'person', id: e.target.value } : { kind: 'all' })}
          >
            <option value="">{t('gallery.people')}</option>
            {p.members.map((m) => (
              <option key={m.id} value={m.id}>{m.id === p.meId ? t('gallery.taggedMe') : m.name}</option>
            ))}
          </select>
        </div>

        {newAlbum !== null && (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newAlbum.trim()) p.onCreateAlbum(newAlbum.trim());
              setNewAlbum(null);
            }}
          >
            <input autoFocus className="flex-1 rounded-theme bg-surface p-2" value={newAlbum} maxLength={40} placeholder={t('gallery.albumName')} onChange={(e) => setNewAlbum(e.target.value)} />
            <button className="rounded-theme bg-primary px-3 text-white">{t('roomSettings.save')}</button>
            <button type="button" className="rounded-theme border-theme border-primary-soft px-3" onClick={() => setNewAlbum(null)}>{t('roomSettings.cancel')}</button>
          </form>
        )}

        {album?.canDelete && (
          <div className="text-sm">
            {!confirmAlbum ? (
              <button className="underline" onClick={() => setConfirmAlbum(true)}>{t('gallery.deleteAlbum')}</button>
            ) : (
              <span className="flex flex-wrap items-center gap-2">
                {t('gallery.deleteAlbumConfirm')}
                <button className="rounded-theme bg-accent px-3 py-1 text-white" onClick={() => { p.onDeleteAlbum(album.id); p.onFilter({ kind: 'all' }); }}>{t('roomSettings.confirmDelete')}</button>
                <button className="rounded-theme border-theme border-primary-soft px-3 py-1" onClick={() => setConfirmAlbum(false)}>{t('roomSettings.cancel')}</button>
              </span>
            )}
          </div>
        )}

        {/* Select and download */}
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <button className={chip(selecting)} aria-pressed={selecting} onClick={() => (selecting ? stopSelecting() : setSelecting(true))}>
            ☑ {t('gallery.select')}
          </button>
          {selecting && (
            <>
              <button className={chip(false)} onClick={() => p.onSelectAll().then((ids) => setSelected(new Set(ids)))}>{t('gallery.selectAll', { n: p.filteredCount })}</button>
              <button className={chip(false)} disabled={selected.size === 0} onClick={() => setSelected(new Set())}>{t('gallery.clear')}</button>
              <button className="rounded-theme bg-primary px-3 py-1 text-white disabled:opacity-50" disabled={selected.size === 0 || busyDownload} onClick={() => p.onDownload([...selected])}>
                ⬇ {t('gallery.downloadN', { n: selected.size })}
              </button>
            </>
          )}
          {!selecting && (
            <button className={chip(false)} disabled={p.filteredCount === 0 || busyDownload} onClick={() => p.onSelectAll().then(p.onDownload)}>
              ⬇ {t('gallery.downloadAll', { n: p.filteredCount })}
            </button>
          )}
          {p.downloading && <span className="text-muted" role="status">{t('gallery.preparing', { done: p.downloading.done, total: p.downloading.total })}</span>}
        </div>

        {!p.loading && p.items.length === 0 && <p className="text-muted">{t('gallery.empty')}</p>}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {p.items.map((i) => {
            const total = Object.values(i.reactions).reduce((n, r) => n + r.count, 0);
            const on = selected.has(i.id);
            return (
              <button
                key={i.id}
                className={`group relative aspect-square overflow-hidden rounded-theme bg-surface-2 ${on ? 'ring-4 ring-primary' : ''}`}
                aria-pressed={selecting ? on : undefined}
                onClick={() => (selecting ? toggleSelect(i.id) : setOpenId(i.id))}
                aria-label={i.caption ?? t('gallery.photoBy', { name: nameOf(i.userId) })}
              >
                {i.thumbUrl && <img src={i.thumbUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
                {total > 0 && <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 text-xs text-white">❤ {total}</span>}
                {i.tags.includes(p.meId) && <span className="absolute right-1 top-1 rounded bg-black/60 px-1.5 text-xs text-white" title={t('gallery.taggedMe')}>🏷</span>}
                {selecting && <span className={`absolute left-1 top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-xs text-white ${on ? 'bg-primary' : 'bg-black/40'}`}>{on ? '✓' : ''}</span>}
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
                : f.kind === 'tag'
                  ? t('gallery.feedTag', { name: nameOf(f.userId), target: f.target === p.meId ? t('gallery.you') : nameOf(f.target ?? '') })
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
  item, meId, isOwner, members, albums, daily, downloading, onClose, onDelete, onReact, onToggleAlbum, onToggleTag, onDownload, signFull, comments, nameOf,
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
      <img src={url} alt={item.caption ?? ''} className="mx-auto max-h-[45vh] w-auto max-w-full rounded-theme" />
      <p className="mt-2 text-sm text-muted">
        {t('gallery.photoBy', { name: nameOf(item.userId) })} · {new Date(item.createdAt).toLocaleString()}
      </p>

      <div className="mt-2 flex flex-wrap gap-2">
        {REACTIONS.map((e) => {
          const r = item.reactions[e];
          return (
            <button key={e} aria-pressed={!!r?.mine} className={chip(!!r?.mine)} onClick={() => onReact(item.id, e)}>
              {e} {r?.count ?? 0}
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex flex-wrap gap-2 text-sm">
        <button className={chip(false)} disabled={!!downloading} onClick={() => onDownload([item.id])}>⬇ {t('gallery.download')}</button>
      </div>

      <h4 className="mt-4 font-display text-sm text-primary">{t('gallery.tagFriends')}</h4>
      <div className="mt-1 flex flex-wrap gap-2">
        {members.map((m) => (
          <button key={m.id} aria-pressed={item.tags.includes(m.id)} className={chip(item.tags.includes(m.id))} onClick={() => onToggleTag(item.id, m.id)}>
            {item.tags.includes(m.id) ? '🏷 ' : ''}{m.id === meId ? t('gallery.you') : m.name}
          </button>
        ))}
      </div>

      <h4 className="mt-4 font-display text-sm text-primary">{t('gallery.albums')}</h4>
      <div className="mt-1 flex flex-wrap gap-2">
        {albums.length === 0 && <span className="text-sm text-muted">{t('gallery.noAlbums')}</span>}
        {albums.map((a) => (
          <button key={a.id} aria-pressed={item.albumIds.includes(a.id)} className={chip(item.albumIds.includes(a.id))} onClick={() => onToggleAlbum(item.id, a.id)}>
            {item.albumIds.includes(a.id) ? '✓ ' : ''}📁 {a.name}
          </button>
        ))}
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
