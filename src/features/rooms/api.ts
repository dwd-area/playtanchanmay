import { supabase } from '@/lib/supabase';

/** `key` empty = random 6-character key. Throws KEY_INVALID or KEY_TAKEN for custom keys. */
export async function createRoom(name: string, key = '') {
  const { data, error } = await supabase.rpc('create_room', { room_name: name, room_key: key.trim() || null });
  if (error) throw error;
  return data as RoomRow;
}

/** Throws ROOM_NOT_FOUND, ROOM_LOCKED, ROOM_FULL or TOO_MANY_ATTEMPTS. */
export async function joinRoom(code: string): Promise<RoomRow> {
  const { data, error } = await supabase.rpc('join_room', { room_code: code.trim() });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as RoomRow | undefined;
  if (!row) throw new Error('ROOM_NOT_FOUND');
  return row;
}

export async function setRoomKey(roomId: string, key: string): Promise<RoomRow> {
  const { data, error } = await supabase.rpc('set_room_key', { rid: roomId, new_key: key });
  if (error) throw error;
  return data as RoomRow;
}

export async function listMyRooms() {
  const { data, error } = await supabase.from('rooms').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function leaveRoom(roomId: string, userId: string) {
  const { error } = await supabase.from('room_members').delete().eq('room_id', roomId).eq('user_id', userId);
  if (error) throw error;
}

export interface RoomRow {
  id: string;
  code: string;
  name: string;
  owner_id: string;
  max_players: number;
  locked: boolean;
  /** ISO time after which the room is purged; null = not scheduled. */
  delete_after: string | null;
}

export interface MemberRow {
  userId: string;
  name: string;
  joinedAt: string;
}

/** Everyone who has joined the room (not only who is online). */
export async function listMembers(roomId: string): Promise<MemberRow[]> {
  const { data: rows, error } = await supabase.from('room_members').select('user_id, joined_at').eq('room_id', roomId).order('joined_at');
  if (error) throw error;
  const ids = (rows ?? []).map((r) => r.user_id);
  const { data: profiles, error: e2 } = await supabase.from('profiles').select('id, display_name').in('id', ids);
  if (e2) throw e2;
  const names = new Map((profiles ?? []).map((p) => [p.id, p.display_name as string]));
  return (rows ?? []).map((r) => ({ userId: r.user_id, name: names.get(r.user_id) ?? '?', joinedAt: r.joined_at }));
}

export async function updateRoom(roomId: string, patch: Partial<Pick<RoomRow, 'name' | 'max_players' | 'locked'>>): Promise<RoomRow> {
  const { data, error } = await supabase.from('rooms').update(patch).eq('id', roomId).select('*').single();
  if (error) throw error;
  return data as RoomRow;
}

export async function kickMember(roomId: string, userId: string) {
  await leaveRoom(roomId, userId); // allowed for the owner by the "members leave or kicked" policy
}

export const DELETE_DELAY_DAYS = 7;

/** The room is not deleted now: the purge-rooms function removes it (and its photos) after 7 days. The owner can cancel meanwhile. */
export async function scheduleRoomDelete(roomId: string): Promise<RoomRow> {
  const at = new Date(Date.now() + DELETE_DELAY_DAYS * 86_400_000).toISOString();
  const { data, error } = await supabase.from('rooms').update({ delete_after: at }).eq('id', roomId).select('*').single();
  if (error) throw error;
  return data as RoomRow;
}

export async function cancelRoomDelete(roomId: string): Promise<RoomRow> {
  const { data, error } = await supabase.from('rooms').update({ delete_after: null }).eq('id', roomId).select('*').single();
  if (error) throw error;
  return data as RoomRow;
}

export async function amIMember(roomId: string, userId: string): Promise<boolean> {
  const { data } = await supabase.from('room_members').select('user_id').eq('room_id', roomId).eq('user_id', userId).maybeSingle();
  return !!data;
}

export const inviteUrl = (code: string) => `${window.location.origin}/join/${code}`;
