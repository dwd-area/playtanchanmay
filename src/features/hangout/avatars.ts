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
export const colorOf = (idx?: number | null): string => COLORS[(idx ?? 0) % COLORS.length];

// The Butler's look. Change `emoji` freely, or set `src: '/assets/avatars/butler.png'` for pixel art.
export const BUTLER: { emoji: string; src?: string } = { emoji: '🎩' };
export const BUTLER_COLOR_IDX = 4;
