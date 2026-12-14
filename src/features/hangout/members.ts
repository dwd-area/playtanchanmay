/**
 * The friend group's own pictures. When someone types one of these names, their picture becomes the default avatar.
 * Matching ignores case, accents and spaces, so "Đức", "duc" and "D Duc" all count as "duc".
 *
 * To add or change a picture: put a square PNG (about 256 px) at public/assets/avatars/<key>.png and, for a new
 * person, add a line below. Replacing a placeholder only needs the same file name.
 */
export interface Member {
  key: string;
  /** Shown in the picker. */
  name: string;
  /** Other spellings that should match (the key itself always matches). */
  aliases: string[];
  src: string;
}

const file = (key: string) => `${import.meta.env.BASE_URL}assets/avatars/${key}.png`;

const LIST: Omit<Member, 'src'>[] = [
  { key: 'dduc', name: 'Đức', aliases: ['duc'] },
  { key: 'manh', name: 'Mạnh', aliases: [] },
  { key: 'huy', name: 'Huy', aliases: [] },
  { key: 'klinh', name: 'Khánh Linh', aliases: ['khanhlinh'] },
  { key: 'tlinh', name: 'Trúc Linh', aliases: ['truclinh'] },
  { key: 'anhs', name: 'Ánh', aliases: ['anh'] },
  { key: 'ngoc', name: 'Ngọc', aliases: [] },
  { key: 'ka', name: 'Ka', aliases: [] },
];

export const MEMBERS: Member[] = LIST.map((m) => ({ ...m, src: file(m.key) }));

/** Lowercase, no accents (including Vietnamese đ), letters and digits only. */
export const normalizeName = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export function matchMember(name: string): Member | undefined {
  const n = normalizeName(name);
  if (!n) return undefined;
  return MEMBERS.find((m) => [m.key, ...m.aliases].some((a) => normalizeName(a) === n));
}

export const memberByKey = (key: string): Member | undefined => MEMBERS.find((m) => m.key === key);
