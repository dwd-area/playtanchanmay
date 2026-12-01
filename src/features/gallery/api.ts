import { supabase } from '@/lib/supabase';
import { toJpeg } from './image';

const BUCKET = 'room-images';
export const REACTIONS = ['❤️', '😂', '🔥', '👍', '😮'] as const;
export const MAX_RAW_BYTES = 15 * 1024 * 1024;
export const MAX_PER_ROOM = 300;

export interface ImageRow {
  id: string;
  room_id: string;
  user_id: string;
  path: string;
  caption: string | null;
  created_at: string;
}
export interface CommentRow {
  id: number;
  image_id: string;
  user_id: string;
  body: string;
  created_at: string;
}
export interface FeedItem {
  kind: 'photo' | 'comment' | 'tag';
  userId: string;
  text: string;
  at: string;
  /** For tags: the tagged person. */
  target?: string;
}

export const thumbPath = (path: string) => path.replace(/\.jpg$/, '_t.jpg');

// ── Signed links (private bucket). Cached for 50 minutes, they are valid for 60. ──
const urlCache = new Map<string, { url: string; exp: number }>();
export async function signedUrls(paths: string[]): Promise<Record<string, string>> {
  const now = Date.now();
  const need = paths.filter((p) => (urlCache.get(p)?.exp ?? 0) < now);
  if (need.length) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(need, 3600);
    if (error) throw error;
    for (const d of data ?? []) if (d.path && d.signedUrl) urlCache.set(d.path, { url: d.signedUrl, exp: now + 50 * 60_000 });
  }
  return Object.fromEntries(paths.map((p) => [p, urlCache.get(p)?.url ?? '']));
}

// ── Photos ──
export async function listImages(roomId: string, before?: string, limit = 24): Promise<ImageRow[]> {
  let q = supabase.from('images').select('*').eq('room_id', roomId).order('created_at', { ascending: false }).limit(limit);
  if (before) q = q.lt('created_at', before);
  const { data, error } = await q;
  if (error) throw error;
  return data as ImageRow[];
}

/** Every photo of the room (at most 300 rows, small). Filtering and paging happen on screen. */
export async function listAllImages(roomId: string): Promise<ImageRow[]> {
  const { data, error } = await supabase.from('images').select('*').eq('room_id', roomId).order('created_at', { ascending: false }).limit(MAX_PER_ROOM);
  if (error) throw error;
  return data as ImageRow[];
}

export async function countImages(roomId: string): Promise<number> {
  const { count, error } = await supabase.from('images').select('id', { count: 'exact', head: true }).eq('room_id', roomId);
  if (error) throw error;
  return count ?? 0;
}

export async function uploadPhoto(roomId: string, userId: string, file: File, caption: string): Promise<ImageRow> {
  const id = crypto.randomUUID();
  const path = `${roomId}/${userId}/${id}.jpg`;
  const [full, thumb] = await Promise.all([toJpeg(file, 1600, 0.85), toJpeg(file, 480, 0.8)]);
  const store = supabase.storage.from(BUCKET);
  const a = await store.upload(path, full, { contentType: 'image/jpeg' });
  if (a.error) throw a.error;
  const b = await store.upload(thumbPath(path), thumb, { contentType: 'image/jpeg' });
  if (b.error) {
    await store.remove([path]);
    throw b.error;
  }
  const { data, error } = await supabase
    .from('images')
    .insert({ id, room_id: roomId, user_id: userId, path, caption: caption.trim().slice(0, 140) || null })
    .select('*')
    .single();
  if (error) {
    await store.remove([path, thumbPath(path)]);
    throw error;
  }
  return data as ImageRow;
}

export async function deleteImage(img: ImageRow) {
  const { error } = await supabase.from('images').delete().eq('id', img.id);
  if (error) throw error;
  await supabase.storage.from(BUCKET).remove([img.path, thumbPath(img.path)]);
}

// ── Reactions ──
export interface ReactionSummary {
  [emoji: string]: { count: number; mine: boolean };
}
export async function listReactions(imageIds: string[], me: string): Promise<Record<string, ReactionSummary>> {
  if (!imageIds.length) return {};
  const { data, error } = await supabase.from('image_reactions').select('image_id, user_id, emoji').in('image_id', imageIds);
  if (error) throw error;
  const out: Record<string, ReactionSummary> = {};
  for (const r of data ?? []) {
    const s = (out[r.image_id] ??= {});
    const e = (s[r.emoji] ??= { count: 0, mine: false });
    e.count++;
    if (r.user_id === me) e.mine = true;
  }
  return out;
}
export async function setReaction(imageId: string, userId: string, emoji: string, on: boolean) {
  const q = on
    ? supabase.from('image_reactions').insert({ image_id: imageId, user_id: userId, emoji })
    : supabase.from('image_reactions').delete().eq('image_id', imageId).eq('user_id', userId).eq('emoji', emoji);
  const { error } = await q;
  if (error) throw error;
}

// ── Comments ──
export async function listComments(imageId: string): Promise<CommentRow[]> {
  const { data, error } = await supabase.from('image_comments').select('*').eq('image_id', imageId).order('id');
  if (error) throw error;
  return data as CommentRow[];
}
export async function addComment(imageId: string, userId: string, body: string): Promise<CommentRow> {
  const { data, error } = await supabase
    .from('image_comments')
    .insert({ image_id: imageId, user_id: userId, body: body.trim().slice(0, 300) })
    .select('*')
    .single();
  if (error) throw error;
  return data as CommentRow;
}
export async function deleteComment(id: number) {
  const { error } = await supabase.from('image_comments').delete().eq('id', id);
  if (error) throw error;
}

// ── Albums ──
export interface AlbumRow {
  id: string;
  room_id: string;
  name: string;
  created_by: string;
  created_at: string;
}
export const MAX_ALBUMS = 20;

export async function listAlbums(roomId: string): Promise<AlbumRow[]> {
  const { data, error } = await supabase.from('albums').select('*').eq('room_id', roomId).order('created_at');
  if (error) throw error;
  return data as AlbumRow[];
}
export async function createAlbum(roomId: string, userId: string, name: string): Promise<AlbumRow> {
  const { data, error } = await supabase.from('albums').insert({ room_id: roomId, created_by: userId, name: name.trim().slice(0, 40) }).select('*').single();
  if (error) throw error;
  return data as AlbumRow;
}
export async function deleteAlbum(id: string) {
  const { error } = await supabase.from('albums').delete().eq('id', id);
  if (error) throw error;
}
export async function listAlbumLinks(roomId: string): Promise<{ album_id: string; image_id: string }[]> {
  const { data, error } = await supabase.from('album_images').select('album_id, image_id, albums!inner(room_id)').eq('albums.room_id', roomId);
  if (error) throw error;
  return (data ?? []).map((r: any) => ({ album_id: r.album_id, image_id: r.image_id }));
}
export async function setAlbumLink(albumId: string, imageId: string, on: boolean) {
  const q = on
    ? supabase.from('album_images').insert({ album_id: albumId, image_id: imageId })
    : supabase.from('album_images').delete().eq('album_id', albumId).eq('image_id', imageId);
  const { error } = await q;
  if (error) throw error;
}

// ── Tags ──
export interface TagRow {
  image_id: string;
  user_id: string;
  tagged_by: string;
}
export async function listTags(roomId: string): Promise<TagRow[]> {
  const { data, error } = await supabase.from('image_tags').select('image_id, user_id, tagged_by, images!inner(room_id)').eq('images.room_id', roomId);
  if (error) throw error;
  return (data ?? []).map((r: any) => ({ image_id: r.image_id, user_id: r.user_id, tagged_by: r.tagged_by }));
}
export async function setTag(imageId: string, userId: string, taggedBy: string, on: boolean) {
  const q = on
    ? supabase.from('image_tags').insert({ image_id: imageId, user_id: userId, tagged_by: taggedBy })
    : supabase.from('image_tags').delete().eq('image_id', imageId).eq('user_id', userId);
  const { error } = await q;
  if (error) throw error;
}

// ── Photo of the day ──
export async function getDaily(roomId: string, day: string): Promise<string | null> {
  const { data, error } = await supabase.from('room_daily_photos').select('image_id').eq('room_id', roomId).eq('day', day).maybeSingle();
  if (error) throw error;
  return (data?.image_id as string | undefined) ?? null;
}
export async function setDaily(roomId: string, day: string, imageId: string, userId: string) {
  const { error } = await supabase.from('room_daily_photos').upsert({ room_id: roomId, day, image_id: imageId, set_by: userId });
  if (error) throw error;
}

// ── Activity feed: latest photos, comments and tags in this room ──
export async function listFeed(roomId: string, limit = 10): Promise<FeedItem[]> {
  const [imgs, cms, tags] = await Promise.all([
    supabase.from('images').select('user_id, caption, created_at').eq('room_id', roomId).order('created_at', { ascending: false }).limit(limit),
    supabase
      .from('image_comments')
      .select('user_id, body, created_at, images!inner(room_id)')
      .eq('images.room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase
      .from('image_tags')
      .select('user_id, tagged_by, created_at, images!inner(room_id)')
      .eq('images.room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(limit),
  ]);
  if (imgs.error) throw imgs.error;
  if (cms.error) throw cms.error;
  if (tags.error) throw tags.error;
  const items: FeedItem[] = [
    ...(imgs.data ?? []).map((i) => ({ kind: 'photo' as const, userId: i.user_id, text: i.caption ?? '', at: i.created_at })),
    ...(cms.data ?? []).map((c) => ({ kind: 'comment' as const, userId: c.user_id, text: c.body, at: c.created_at })),
    ...(tags.data ?? []).map((g) => ({ kind: 'tag' as const, userId: g.tagged_by, target: g.user_id, text: '', at: g.created_at })),
  ];
  return items.sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, limit);
}
