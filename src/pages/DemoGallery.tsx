import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SettingsBar } from '@/components/common/SettingsBar';
import { GalleryView, type GalleryFilter, type GalleryItem } from '@/features/gallery/GalleryView';
import { makeArt } from '@/games/jigsaw/art';
import type { CommentRow, FeedItem } from '@/features/gallery/api';
import { pickDaily } from '@/features/gallery/logic';
import { useT } from '@/i18n';

// UI-only gallery: fake photos, albums, tags and comments kept in memory. Uploading really shrinks and shows your own picture.
const NAMES = { me: 'You', a: 'An', b: 'Binh' };
const MEMBERS = [{ id: 'me', name: 'You' }, { id: 'a', name: 'An' }, { id: 'b', name: 'Binh' }];

export default function DemoGallery() {
  const { t } = useT();
  const [items, setItems] = useState<GalleryItem[]>(() =>
    Array.from({ length: 8 }, (_, i) => ({
      id: `p${i}`,
      userId: ['a', 'b', 'me'][i % 3],
      caption: i % 2 ? `Sunset #${i}` : null,
      createdAt: new Date(Date.now() - i * 3_600_000).toISOString(),
      thumbUrl: makeArt(100 + i),
      reactions: (i % 3 === 0 ? { '❤️': { count: 2, mine: false } } : {}) as GalleryItem['reactions'],
      albumIds: i < 3 ? ['al1'] : [],
      tags: i % 4 === 0 ? ['me', 'a'] : [],
    }))
  );
  const [albums, setAlbums] = useState([{ id: 'al1', name: 'Trip' }]);
  const [filter, setFilter] = useState<GalleryFilter>({ kind: 'all' });
  const [dailyId, setDailyId] = useState<string | null>(null);
  const [feed, setFeed] = useState<FeedItem[]>([{ kind: 'photo', userId: 'a', text: '', at: new Date().toISOString() }]);
  const [uploading, setUploading] = useState(0);
  const [downloading, setDownloading] = useState<{ done: number; total: number } | null>(null);
  const comments = useRef<Record<string, CommentRow[]>>({ p0: [{ id: 1, image_id: 'p0', user_id: 'b', body: 'Nice one!', created_at: new Date().toISOString() }] });
  const next = useRef(10);
  const full = useMemo(() => new Map<string, string>(), []);

  const shown = items.filter((i) =>
    filter.kind === 'album' ? i.albumIds.includes(filter.id) : filter.kind === 'person' ? i.tags.includes(filter.id) : true
  );
  const dailyItem = items.find((i) => i.id === (dailyId ?? pickDaily(items.map((x) => x.id), 'demo'))) ?? null;
  const patch = (id: string, f: (x: GalleryItem) => GalleryItem) => setItems((l) => l.map((x) => (x.id === id ? f(x) : x)));

  return (
    <div className="mx-auto max-w-5xl space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm underline" to="/demo">← {t('room.backToRoom')}</Link>
        <h2 className="font-display text-primary">{t('gallery.title')} (demo)</h2>
        <SettingsBar />
      </div>
      <GalleryView
        items={shown}
        filteredCount={shown.length}
        filter={filter}
        onFilter={setFilter}
        albums={albums.map((a) => ({ ...a, count: items.filter((i) => i.albumIds.includes(a.id)).length, canDelete: true }))}
        members={MEMBERS}
        names={NAMES}
        meId="me"
        isOwner
        feed={feed}
        hasMore={false}
        loading={false}
        atLimit={false}
        uploading={uploading}
        daily={dailyItem ? { item: dailyItem, chosen: dailyId === dailyItem.id } : null}
        downloading={downloading}
        onMore={() => {}}
        onUpload={async (files, caption) => {
          setUploading(files.length);
          for (const f of files) {
            const url = URL.createObjectURL(f);
            const id = `u${next.current++}`;
            full.set(id, url);
            setItems((l) => [{ id, userId: 'me', caption: caption.trim() || null, createdAt: new Date().toISOString(), thumbUrl: url, reactions: {}, albumIds: [], tags: [] }, ...l]);
            setFeed((fd) => [{ kind: 'photo' as const, userId: 'me', text: '', at: new Date().toISOString() }, ...fd].slice(0, 10));
            setUploading((n) => n - 1);
          }
        }}
        onDelete={(id) => setItems((l) => l.filter((x) => x.id !== id))}
        onReact={(id, emoji) =>
          patch(id, (x) => {
            const e = x.reactions[emoji] ?? { count: 0, mine: false };
            return { ...x, reactions: { ...x.reactions, [emoji]: { count: Math.max(0, e.count + (e.mine ? -1 : 1)), mine: !e.mine } } };
          })
        }
        onSetDaily={setDailyId}
        onCreateAlbum={(name) => setAlbums((l) => [...l, { id: `al${next.current++}`, name }])}
        onDeleteAlbum={(id) => {
          setAlbums((l) => l.filter((a) => a.id !== id));
          setItems((l) => l.map((x) => ({ ...x, albumIds: x.albumIds.filter((a) => a !== id) })));
          setFilter({ kind: 'all' });
        }}
        onToggleAlbum={(imageId, albumId) =>
          patch(imageId, (x) => ({ ...x, albumIds: x.albumIds.includes(albumId) ? x.albumIds.filter((a) => a !== albumId) : [...x.albumIds, albumId] }))
        }
        onToggleTag={(imageId, userId) => {
          patch(imageId, (x) => ({ ...x, tags: x.tags.includes(userId) ? x.tags.filter((u) => u !== userId) : [...x.tags, userId] }));
          setFeed((fd) => [{ kind: 'tag' as const, userId: 'me', target: userId, text: '', at: new Date().toISOString() }, ...fd].slice(0, 10));
        }}
        onSelectAll={async () => shown.map((i) => i.id)}
        onDownload={async (ids) => {
          // Demo: pretend to prepare, nothing is saved.
          for (let d = 1; d <= ids.length; d++) {
            setDownloading({ done: d, total: ids.length });
            await new Promise((r) => setTimeout(r, 250));
          }
          setDownloading(null);
        }}
        signFull={async (id) => full.get(id) ?? items.find((x) => x.id === id)?.thumbUrl ?? ''}
        comments={{
          list: async (id) => comments.current[id] ?? [],
          add: async (id, text) => {
            const c: CommentRow = { id: next.current++, image_id: id, user_id: 'me', body: text, created_at: new Date().toISOString() };
            comments.current[id] = [...(comments.current[id] ?? []), c];
            setFeed((fd) => [{ kind: 'comment' as const, userId: 'me', text, at: c.created_at }, ...fd].slice(0, 10));
            return c;
          },
          remove: async (cid) => {
            for (const k of Object.keys(comments.current)) comments.current[k] = comments.current[k].filter((c) => c.id !== cid);
          },
        }}
      />
    </div>
  );
}
