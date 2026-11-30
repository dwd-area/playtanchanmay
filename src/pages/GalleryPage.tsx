import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRoom } from '@/features/rooms/RoomLayout';
import { listMembers } from '@/features/rooms/api';
import { useToast } from '@/components/common/Toast';
import { GalleryView, type GalleryItem } from '@/features/gallery/GalleryView';
import {
  addComment, countImages, deleteComment, deleteImage, listComments, listFeed, listImages, listReactions, MAX_PER_ROOM, MAX_RAW_BYTES,
  setReaction, signedUrls, thumbPath, uploadPhoto, type FeedItem, type ImageRow, type ReactionSummary,
} from '@/features/gallery/api';
import { useT } from '@/i18n';

const PAGE = 24;

export default function GalleryPage() {
  const { t } = useT();
  const toast = useToast();
  const { room, me, chan } = useRoom();
  const [rows, setRows] = useState<ImageRow[]>([]);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [reactions, setReactions] = useState<Record<string, ReactionSummary>>({});
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(0);
  const [total, setTotal] = useState(0);
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  async function hydrate(batch: ImageRow[]) {
    const [urls, rx] = await Promise.all([signedUrls(batch.map((r) => thumbPath(r.path))), listReactions(batch.map((r) => r.id), me.id)]);
    setThumbs((prev) => ({ ...prev, ...urls }));
    setReactions((prev) => ({ ...prev, ...rx }));
  }

  async function reload() {
    setLoading(true);
    try {
      const first = await listImages(room.id, undefined, PAGE);
      setRows(first);
      setHasMore(first.length === PAGE);
      await hydrate(first);
      const [f, n] = await Promise.all([listFeed(room.id), countImages(room.id)]);
      setFeed(f);
      setTotal(n);
    } catch (e) {
      console.error(e);
      toast(t('errors.generic'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
    listMembers(room.id).then((m) => setNames(Object.fromEntries(m.map((x) => [x.userId, x.name])))).catch(console.error);
  }, [room.id]);

  // Someone added, removed or commented: a content-free ping, we reload the first page.
  useEffect(() => chan.on('gallery:new', () => void reload()), [chan, room.id]);

  async function onMore() {
    const last = rows[rows.length - 1];
    if (!last) return;
    setLoading(true);
    try {
      const next = await listImages(room.id, last.created_at, PAGE);
      setRows((r) => [...r, ...next]);
      setHasMore(next.length === PAGE);
      await hydrate(next);
    } finally {
      setLoading(false);
    }
  }

  async function onUpload(files: File[], caption: string) {
    const picked = files.slice(0, 10);
    setUploading(picked.length);
    for (const file of picked) {
      try {
        if (!file.type.startsWith('image/')) throw new Error(t('gallery.notImage', { name: file.name }));
        if (file.size > MAX_RAW_BYTES) throw new Error(t('gallery.tooBig', { name: file.name }));
        if (total + 1 > MAX_PER_ROOM) throw new Error(t('gallery.limit', { n: MAX_PER_ROOM }));
        const row = await uploadPhoto(room.id, me.id, file, caption);
        setRows((r) => [row, ...r]);
        setTotal((n) => n + 1);
        await hydrate([row]);
      } catch (e: any) {
        toast(e?.message && !/^[A-Z_]+$/.test(e.message) ? e.message : t('errors.generic'));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    chan.send('gallery:new', null);
    void listFeed(room.id).then(setFeed).catch(console.error);
  }

  const items: GalleryItem[] = rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    caption: r.caption,
    createdAt: r.created_at,
    thumbUrl: thumbs[thumbPath(r.path)] ?? '',
    reactions: reactions[r.id] ?? {},
  }));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Link className="text-sm underline" to={`/room/${room.code}`}>← {t('room.backToRoom')}</Link>
        <h2 className="font-display text-primary">{t('gallery.title')}</h2>
        <span className="text-xs text-muted">{total}/{MAX_PER_ROOM}</span>
      </div>
      <GalleryView
        items={items}
        names={names}
        meId={me.id}
        isOwner={room.owner_id === me.id}
        feed={feed}
        hasMore={hasMore}
        loading={loading}
        atLimit={total >= MAX_PER_ROOM}
        uploading={uploading}
        onMore={onMore}
        onUpload={onUpload}
        onDelete={(id) => {
          const row = rowsRef.current.find((r) => r.id === id);
          if (!row) return;
          deleteImage(row)
            .then(() => {
              setRows((r) => r.filter((x) => x.id !== id));
              setTotal((n) => n - 1);
              chan.send('gallery:new', null);
            })
            .catch(() => toast(t('errors.generic')));
        }}
        onReact={(id, emoji) => {
          const mine = reactions[id]?.[emoji]?.mine ?? false;
          setReactions((prev) => {
            const cur = { ...(prev[id] ?? {}) };
            const e = cur[emoji] ?? { count: 0, mine: false };
            cur[emoji] = { count: Math.max(0, e.count + (mine ? -1 : 1)), mine: !mine };
            return { ...prev, [id]: cur };
          });
          setReaction(id, me.id, emoji, !mine).catch(() => void reload());
        }}
        signFull={async (id) => {
          const row = rowsRef.current.find((r) => r.id === id);
          return row ? (await signedUrls([row.path]))[row.path] : '';
        }}
        comments={{
          list: listComments,
          add: async (id, text) => {
            const c = await addComment(id, me.id, text);
            chan.send('gallery:new', null);
            return c;
          },
          remove: deleteComment,
        }}
      />
    </div>
  );
}
