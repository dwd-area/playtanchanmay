import { validProfile, type Profile } from '../fortune/astro';

export interface DuyenState {
  /** Who joined, with only the derived profile (sign, animal, nạp âm). */
  profiles: Record<string, Profile>;
}
export type DuyenAction = { type: 'join'; profile: Profile } | { type: 'leave' };
export const init = (): DuyenState => ({ profiles: {} });

export function reduce(s: DuyenState, a: DuyenAction, who: string): DuyenState {
  if (a.type === 'leave') {
    const { [who]: _gone, ...rest } = s.profiles;
    return { profiles: rest };
  }
  if (!validProfile(a.profile)) throw new Error('bad profile');
  const { sign, chi, napAm } = a.profile;
  return { profiles: { ...s.profiles, [who]: { sign, chi, napAm } } };
}
