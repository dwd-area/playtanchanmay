import { supabase } from '@/lib/supabase';

export type MessageKind = 'user' | 'ask' | 'butler' | 'system';

export interface ChatMessage {
  id: number;
  user_id: string | null;
  recipient_id: string | null;
  kind: MessageKind;
  persona: string | null;
  body: string;
  created_at: string;
  sender: { display_name: string } | null;
}

// messages has two foreign keys to profiles (user_id, recipient_id), so the embed names the one it wants.
const SELECT = 'id, user_id, recipient_id, kind, persona, body, created_at, sender:profiles!messages_user_id_fkey(display_name)';

/** null = room-wide chat; otherwise the private thread between `me` and `peer`. RLS also enforces who may read what. */
export type Thread = { me: string; peer: string } | null;

const base = (roomId: string, thread: Thread) => {
  const q = supabase.from('messages').select(SELECT).eq('room_id', roomId);
  if (!thread) return q.is('recipient_id', null);
  const { me, peer } = thread;
  return q.or(`and(user_id.eq.${me},recipient_id.eq.${peer}),and(user_id.eq.${peer},recipient_id.eq.${me})`);
};

/** Newest `limit` room-wide messages, returned oldest first. */
export async function fetchLatest(roomId: string, limit = 30, thread: Thread = null): Promise<ChatMessage[]> {
  const { data, error } = await base(roomId, thread).order('id', { ascending: false }).limit(limit);
  if (error) throw error;
  return (data as unknown as ChatMessage[]).reverse();
}

/** The `limit` messages just before `beforeId` (scroll-up paging), oldest first. */
export async function fetchBefore(roomId: string, beforeId: number, limit = 30, thread: Thread = null): Promise<ChatMessage[]> {
  const { data, error } = await base(roomId, thread).lt('id', beforeId).order('id', { ascending: false }).limit(limit);
  if (error) throw error;
  return (data as unknown as ChatMessage[]).reverse();
}

/** Only messages newer than `afterId`, so a "new message" ping costs one tiny query. */
export async function fetchAfter(roomId: string, afterId: number, limit = 100, thread: Thread = null): Promise<ChatMessage[]> {
  const { data, error } = await base(roomId, thread).gt('id', afterId).order('id', { ascending: true }).limit(limit);
  if (error) throw error;
  return data as unknown as ChatMessage[];
}

export async function sendMessage(
  roomId: string,
  userId: string,
  body: string,
  kind: 'user' | 'ask' = 'user',
  recipientId: string | null = null
): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('messages')
    .insert({ room_id: roomId, user_id: userId, body: body.trim(), kind, recipient_id: recipientId })
    .select(SELECT)
    .single();
  if (error) throw error;
  return data as unknown as ChatMessage;
}

/** Recent private messages sent to me in this room (used once on load to work out unread dots). */
export async function fetchRecentDmsToMe(roomId: string, me: string, limit = 50): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('messages')
    .select(SELECT)
    .eq('room_id', roomId)
    .eq('recipient_id', me)
    .order('id', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data as unknown as ChatMessage[];
}
