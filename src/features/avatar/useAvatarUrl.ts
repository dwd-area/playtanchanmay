import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export const AVATAR_BUCKET = 'avatars';
const TTL_MS = 50 * 60_000; // signed links last an hour; refresh a little earlier
const cache = new Map<string, { url: string; until: number }>();
const pending = new Map<string, Promise<string | null>>();

/** A temporary link to someone's selfie. Only people who share a room with them are allowed to get one. */
export function fetchAvatarUrl(path: string): Promise<string | null> {
  const hit = cache.get(path);
  if (hit && hit.until > Date.now()) return Promise.resolve(hit.url);
  const running = pending.get(path);
  if (running) return running;
  const p = supabase.storage
    .from(AVATAR_BUCKET)
    .createSignedUrl(path, 3600)
    .then(({ data }) => {
      if (!data?.signedUrl) return null;
      cache.set(path, { url: data.signedUrl, until: Date.now() + TTL_MS });
      return data.signedUrl;
    })
    .catch(() => null)
    .finally(() => pending.delete(path));
  pending.set(path, p);
  return p;
}

export function useAvatarUrl(path: string | null): string | null {
  const [url, setUrl] = useState<string | null>(() => (path ? cache.get(path)?.url ?? null : null));
  useEffect(() => {
    if (!path) {
      setUrl(null);
      return;
    }
    let live = true;
    void fetchAvatarUrl(path).then((u) => live && setUrl(u));
    return () => {
      live = false;
    };
  }, [path]);
  return url;
}
