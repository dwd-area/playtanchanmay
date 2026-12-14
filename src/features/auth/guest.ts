import { supabase } from '@/lib/supabase';
import { safeGet, safeSet } from '@/lib/storage';

export interface GuestProfile {
  name: string;
  avatar: string;
  colorIdx: number;
}

const KEYS = { name: 'pt-name', avatar: 'pt-avatar', color: 'pt-color', picked: 'pt-avatar-picked' };

/** True once the person chose an avatar themselves. Until then a name that matches a friend picks their picture. */
export const hasPickedAvatar = (): boolean => safeGet(KEYS.picked) === '1';
export const rememberAvatar = (avatar: string, picked: boolean): void => {
  safeSet(KEYS.avatar, avatar);
  if (picked) safeSet(KEYS.picked, '1');
};

/** Last-used identity details, remembered in this browser only. */
export function loadGuestPrefs(): GuestProfile {
  const color = Number(safeGet(KEYS.color));
  return {
    name: safeGet(KEYS.name) ?? '',
    avatar: safeGet(KEYS.avatar) ?? 'cat',
    colorIdx: Number.isInteger(color) && color >= 0 && color < 6 ? color : 0,
  };
}

export async function signInGuest(profile: GuestProfile, captchaToken?: string) {
  const name = profile.name.trim().slice(0, 24);
  if (!name) throw new Error('nameRequired');

  const { data: { session } } = await supabase.auth.getSession();
  let user = session?.user ?? null;

  if (!user) {
    const { data, error } = await supabase.auth.signInAnonymously({ options: { captchaToken } });
    if (error) throw error;
    user = data.user!;
  }

  const { error } = await supabase
    .from('profiles')
    .upsert({ id: user.id, display_name: name, avatar: profile.avatar, color_idx: profile.colorIdx });
  if (error) throw error;

  safeSet(KEYS.name, name);
  safeSet(KEYS.avatar, profile.avatar);
  safeSet(KEYS.color, String(profile.colorIdx));
  return user;
}
