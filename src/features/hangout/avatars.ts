import { memberByKey } from './members';

// Placeholder avatars. To use real pixel art later, add `src: '/assets/avatars/cat.png'` to an entry
// and PixelAvatar will render the image instead of the emoji.
export const AVATARS = [
  { id: 'cat', emoji: '🐱' },
  { id: 'dog', emoji: '🐶' },
  { id: 'fox', emoji: '🦊' },
  { id: 'panda', emoji: '🐼' },
  { id: 'frog', emoji: '🐸' },
  { id: 'rabbit', emoji: '🐰' },
] as const satisfies readonly { id: string; emoji: string; src?: string }[];

export type AvatarId = (typeof AVATARS)[number]['id'];
export const DEFAULT_AVATAR: AvatarId = 'cat';

// Soft pastel colors from the brand palette, used for name tags and the avatar picker.
export const COLORS = ['#A78BFA', '#F0ABFC', '#93C5FD', '#86EFAC', '#FDE68A', '#FDA4AF'] as const;

export const findAvatar = (id?: string | null): { id: string; emoji: string; src?: string } =>
  AVATARS.find((a) => a.id === id) ?? AVATARS[0];

/**
 * What `profiles.avatar` can hold:
 *   cat            one of the animals above
 *   member:dduc    a picture of one of the friends (see members.ts), optionally followed by ;chibi and/or ;jiggle
 *   img:<path>     a selfie in the private "avatars" bucket, optionally followed by ;jiggle
 */
export type ParsedAvatar =
  | { kind: 'preset'; id: string; emoji: string }
  | { kind: 'member'; key: string; name: string; src: string; chibi: boolean; jiggle: boolean }
  | { kind: 'custom'; path: string; jiggle: boolean };

/** <user id>/<timestamp>.webp or .png: the only shape we ever upload, so odd values from other people are ignored. */
const CUSTOM_PATH = /^[0-9a-f-]{36}\/\d{10,16}\.(webp|png)$/;

export function parseAvatar(v?: string | null): ParsedAvatar {
  if (v?.startsWith('member:')) {
    const [key, ...flags] = v.slice(7).split(';');
    const m = memberByKey(key);
    if (m) return { kind: 'member', key: m.key, name: m.name, src: m.src, chibi: flags.includes('chibi'), jiggle: flags.includes('jiggle') };
  }
  if (v?.startsWith('img:')) {
    const [path, ...flags] = v.slice(4).split(';');
    if (CUSTOM_PATH.test(path)) return { kind: 'custom', path, jiggle: flags.includes('jiggle') };
  }
  const a = findAvatar(v);
  return { kind: 'preset', id: a.id, emoji: a.emoji };
}

export const memberAvatar = (key: string, o: { chibi?: boolean; jiggle?: boolean } = {}) =>
  `member:${key}${o.chibi ? ';chibi' : ''}${o.jiggle ? ';jiggle' : ''}`;
export const customAvatar = (path: string, jiggle: boolean) => `img:${path}${jiggle ? ';jiggle' : ''}`;
export const colorOf = (idx?: number | null): string => COLORS[(idx ?? 0) % COLORS.length];

// The Butler's look. Change `emoji` freely, or set `src: '/assets/avatars/butler.png'` for pixel art.
export const BUTLER: { emoji: string; src?: string } = { emoji: '🎩' };
export const BUTLER_COLOR_IDX = 4;
