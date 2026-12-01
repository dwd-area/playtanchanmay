import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useRoom } from '@/features/rooms/RoomLayout';
import { listMembers } from '@/features/rooms/api';
import { useToast } from '@/components/common/Toast';
import { GalleryView, type GalleryFilter, type GalleryItem } from '@/features/gallery/GalleryView';
import {
  addComment, createAlbum, deleteAlbum, deleteComment, deleteImage, getDaily, listAlbumLinks, listAlbums, listAllImages, listComments, listFeed,
  listReactions, listTags, MAX_PER_ROOM, MAX_RAW_BYTES, setAlbumLink, setDaily, setReaction, setTag, signedUrls, thumbPath, uploadPhoto,
  type AlbumRow, type FeedItem, type ImageRow, type ReactionSummary, type TagRow,
} from '@/features/gallery/api';
import { downloadPhotos } from '@/features/gallery/download';
import { chunk, localDay, photoFileName, pickDaily } from '@/features/gallery/logic';
import { useT } from '@/i18n';

const PAGE = 24;

export default function GalleryPage() {
  const { t } = useT();
  const toast = useToast();
  const { room, me, chan } = useRoom();
  const day = localDay();
  const isOwner = room.owner_id === me.id;

  const [all, setAll] = useState<ImageRow[]>([]);
  const [albums, setAlbums] = useState<AlbumRow[]>([]);
  const [links, setLinks] = useState<{ album_id: string; image_id: string }[]>([]);
  const [tags, setTags] = useState<TagRow[]>([]);
  const [chosenDaily, setChosenDaily] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [reactions, setReactions] = useState<Record<string, ReactionSummary>>({});
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});
  const [members, setMembers] = useState<{ id: string; name: string }[]>([]);
  const [filter, setFilter] = useState<GalleryFilter>({ kind: 'all' });
  const [shown, setShown] = useState(PAGE);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(0);
  const [downloading, setDownloading] = useState<{ done: number; total: number } | null>(null);
  const allRef = useRef(all);
  allRef.current = all;

  const fail = () => toast(t('errors.generic'));
  const ping = () => chan.send('gallery:new', null);

  async function reload() {
    setLoading(true);
    try {
      const rows = await listAllImages(room.id);
      const [al, lk, tg, dl, fd, rx] = await Promise.all([
        listAlbums(room.id),
        listAlbumLinks(room.id),
        listTags(room.id),
        getDaily(room.id, day),
        listFeed(room.id),
        Promise.all(chunk(rows.map((r) => r.id), 80).map((ids) => listReactions(ids, me.id))),
      ]);
      setAll(rows);
      setAlbums(al);
      setLinks(lk);
      setTags(tg);
      setChosenDaily(dl);
      setFeed(fd);
      setReactions(Object.assign({}, ...rx));
    } catch (e) {
      console.error(e);
      fail();
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
    listMembers(room.id)
      .then((m) => {
        setNames(Object.fromEntries(m.map((x) => [x.userId, x.name])));
        const list = m.map((x) => ({ id: x.userId, name: x.name }));
        setMembers([...list.filter((x) => x.id === me.id), ...list.filter((x) => x.id !== me.id)]);
      })
      .catch(console.error);
  }, [room.id]);

  // Someone changed something: a content-free ping, we reload.
  useEffect(() => chan.on('gallery:new', () => void reload()), [chan, room.id]);

  // What is on screen
  const filtered = useMemo(() => {
    if (filter.kind === 'album') {
      const ids = new Set(links.filter((l) => l.album_id === filter.id).map((l) => l.image_id));
      return all.filter((r) => ids.has(r.id));
    }
    if (filter.kind === 'person') {
      const ids = new Set(tags.filter((g) => g.user_id === filter.id).map((g) => g.image_id));
      return all.filter((r) => ids.has(r.id));
    }
    return all;
  }, [all, links, tags, filter]);

  const dailyRow = useMemo(() => {
    const id = all.some((r) => r.id === chosenDaily) ? chosenDaily : pickDaily(all.map((r) => r.id), `${room.id}:${day}`);
    return all.find((r) => r.id === id) ?? null;
  }, [all, chosenDaily, room.id, day]);

  const visible = filtered.slice(0, shown);

  // Sign thumbnails only for what is shown.
  useEffect(() => {
    const need = [...visible, ...(dailyRow ? [dailyRow] : [])].map((r) => thumbPath(r.path)).filter((p) => !thumbs[p]);
    if (!need.length) return;
    signedUrls(need).then((u) => setThumbs((prev) => ({ ...prev, ...u }))).catch(console.error);
  }, [visible.map((r) => r.id).join(','), dailyRow?.id]);

  const toItem = (r: ImageRow): GalleryItem => ({
    id: r.id,
    userId: r.user_id,
    caption: r.caption,
    createdAt: r.created_at,
    thumbUrl: thumbs[thumbPath(r.path)] ?? '',
    reactions: reactions[r.id] ?? {},
    albumIds: links.filter((l) => l.image_id === r.id).map((l) => l.album_id),
    tags: tags.filter((g) => g.image_id === r.id).map((g) => g.user_id),
  });

  async function onUpload(files: File[], caption: string) {
    const picked = files.slice(0, 10);
    setUploading(picked.length);
    let count = allRef.current.length;
    for (const file of picked) {
      try {
        if (!file.type.startsWith('image/')) throw new Error(t('gallery.notImage', { name: file.name }));
        if (file.size > MAX_RAW_BYTES) throw new Error(t('gallery.tooBig', { name: file.name }));
        if (count + 1 > MAX_PER_ROOM) throw new Error(t('gallery.limit', { n: MAX_PER_ROOM }));
        const row = await uploadPhoto(room.id, me.id, file, caption);
        count++;
        setAll((r) => [row, ...r]);
      } catch (e: any) {
        toast(e?.message && !/^[A-Z_]+$/.test(e.message) ? e.message : t('errors.generic'));
      } finally {
        setUploading((n) => n - 1);
      }
    }
    ping();
    void listFeed(room.id).then(setFeed).catch(console.error);
  }

  async function onDownload(ids: string[]) {
    const wanted = new Set(ids);
    const rows = allRef.current.filter((r) => wanted.has(r.id)); // newest first, like the grid
    if (!rows.length) return;
    setDownloading({ done: 0, total: rows.length });
    try {
      const urls = (await Promise.all(chunk(rows.map((r) => r.path), 100).map((p) => signedUrls(p)))).reduce((a, b) => ({ ...a, ...b }), {});
      await downloadPhotos(
        rows.map((r, i) => ({ name: photoFileName(i, r.caption, rows.length), url: urls[r.path] })),
        `${room.code}-${day}`,
        (done, total) => setDownloading({ done, total })
      );
    } catch (e) {
      console.error(e);
      fail();
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Link className="text-sm underline" to={`/room/${room.code}`}>← {t('room.backToRoom')}</Link>
        <h2 className="font-display text-primary">{t('gallery.title')}</h2>
        <span className="text-xs text-muted">{all.length}/{MAX_PER_ROOM}</span>
      </div>
      <GalleryView
        items={visible.map(toItem)}
        filteredCount={filtered.length}
        filter={filter}
        onFilter={(f) => {
          setFilter(f);
          setShown(PAGE);
        }}
        albums={albums.map((a) => ({ id: a.id, name: a.name, count: links.filter((l) => l.album_id === a.id).length, canDelete: a.created_by === me.id || isOwner }))}
        members={members}
        names={names}
        meId={me.id}
        isOwner={isOwner}
        feed={feed}
        hasMore={filtered.length > shown}
        loading={loading}
        atLimit={all.length >= MAX_PER_ROOM}
        uploading={uploading}
        daily={dailyRow ? { item: toItem(dailyRow), chosen: dailyRow.id === chosenDaily } : null}
        downloading={downloading}
        onMore={() => setShown((s) => s + PAGE)}
        onUpload={onUpload}
        onDelete={(id) => {
          const row = allRef.current.find((r) => r.id === id);
          if (!row) return;
          deleteImage(row)
            .then(() => {
              setAll((r) => r.filter((x) => x.id !== id));
              setLinks((l) => l.filter((x) => x.image_id !== id));
              setTags((g) => g.filter((x) => x.image_id !== id));
              ping();
            })
            .catch(fail);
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
        onSetDaily={(id) =>
          setDaily(room.id, day, id, me.id)
            .then(() => {
              setChosenDaily(id);
              ping();
            })
            .catch(fail)
        }
        onCreateAlbum={(name) =>
          createAlbum(room.id, me.id, name)
            .then((a) => {
              setAlbums((l) => [...l, a]);
              ping();
            })
            .catch(fail)
        }
        onDeleteAlbum={(id) =>
          deleteAlbum(id)
            .then(() => {
              setAlbums((l) => l.filter((a) => a.id !== id));
              setLinks((l) => l.filter((x) => x.album_id !== id));
              ping();
            })
            .catch(fail)
        }
        onToggleAlbum={(imageId, albumId) => {
          const on = !links.some((l) => l.album_id === albumId && l.image_id === imageId);
          setLinks((l) => (on ? [...l, { album_id: albumId, image_id: imageId }] : l.filter((x) => !(x.album_id === albumId && x.image_id === imageId))));
          setAlbumLink(albumId, imageId, on).then(ping).catch(() => void reload());
        }}
        onToggleTag={(imageId, userId) => {
          const on = !tags.some((g) => g.image_id === imageId && g.user_id === userId);
          setTags((g) => (on ? [...g, { image_id: imageId, user_id: userId, tagged_by: me.id }] : g.filter((x) => !(x.image_id === imageId && x.user_id === userId))));
          setTag(imageId, userId, me.id, on)
            .then(() => {
              ping();
              void listFeed(room.id).then(setFeed).catch(console.error);
            })
            .catch(() => void reload());
        }}
        onSelectAll={async () => filtered.map((r) => r.id)}
        onDownload={onDownload}
        signFull={async (id) => {
          const row = allRef.current.find((r) => r.id === id);
          return row ? (await signedUrls([row.path]))[row.path] : '';
        }}
        comments={{
          list: listComments,
          add: async (id, text) => {
            const c = await addComment(id, me.id, text);
            ping();
            return c;
          },
          remove: deleteComment,
        }}
      />
    </div>
  );
}
