import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { SettingsBar } from '@/components/common/SettingsBar';
import { GalleryView, type GalleryItem } from '@/features/gallery/GalleryView';
import { makeArt } from '@/games/jigsaw/art';
import type { CommentRow, FeedItem } from '@/features/gallery/api';
import { useT } from '@/i18n';

// UI-only gallery: fake photos, comments and reactions kept in memory. Uploading really shrinks and shows your own picture.
const NAMES = { me: 'You', a: 'An', b: 'Binh' };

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
    }))
  );
  const [feed, setFeed] = useState<FeedItem[]>([{ kind: 'photo', userId: 'a', text: '', at: new Date().toISOString() }]);
  const [uploading, setUploading] = useState(0);
  const comments = useRef<Record<string, CommentRow[]>>({ p0: [{ id: 1, image_id: 'p0', user_id: 'b', body: 'Nice one!', created_at: new Date().toISOString() }] });
  const next = useRef(10);
  const full = useMemo(() => new Map<string, string>(), []);

  return (
    <div className="mx-auto max-w-5xl space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm underline" to="/demo">← {t('room.backToRoom')}</Link>
        <h2 className="font-display text-primary">{t('gallery.title')} (demo)</h2>
        <SettingsBar />
      </div>
      <GalleryView
        items={items}
        names={NAMES}
        meId="me"
        isOwner
        feed={feed}
        hasMore={false}
        loading={false}
        atLimit={false}
        uploading={uploading}
        onMore={() => {}}
        onUpload={async (files, caption) => {
          setUploading(files.length);
          for (const f of files) {
            const url = URL.createObjectURL(f);
            const id = `u${next.current++}`;
            full.set(id, url);
            setItems((l) => [{ id, userId: 'me', caption: caption.trim() || null, createdAt: new Date().toISOString(), thumbUrl: url, reactions: {} }, ...l]);
            setFeed((fd) => [{ kind: 'photo' as const, userId: 'me', text: '', at: new Date().toISOString() }, ...fd].slice(0, 10));
            setUploading((n) => n - 1);
          }
        }}
        onDelete={(id) => setItems((l) => l.filter((x) => x.id !== id))}
        onReact={(id, emoji) =>
          setItems((l) =>
            l.map((x) => {
              if (x.id !== id) return x;
              const e = x.reactions[emoji] ?? { count: 0, mine: false };
              return { ...x, reactions: { ...x.reactions, [emoji]: { count: Math.max(0, e.count + (e.mine ? -1 : 1)), mine: !e.mine } } };
            })
          )
        }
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
