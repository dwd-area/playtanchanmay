/**
 * The friend group's own pictures. When someone types one of these names, their picture becomes the default avatar.
 * Matching ignores case, accents and spaces, so "Đức", "duc" and "D Duc" all count as "duc".
 *
 * Matching is forgiving: repeated letters collapse (aanh = anh), digits are ignored (manh99), one typo or swapped
 * pair of letters is tolerated (ahn), and a nickname at the start or end of a longer name counts (nguyen anh).
 * A name that fits more than one friend ("linh") offers all of them and picks none.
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
  /** The chibi drawing made by scripts/make-chibi.mjs. May not exist yet. */
  chibiSrc: string;
}

const file = (key: string) => `${import.meta.env.BASE_URL}assets/avatars/${key}.png`;

const LIST: Omit<Member, 'src' | 'chibiSrc'>[] = [
  { key: 'dduc', name: 'Đức', aliases: ['duc', 'dduc', 'duong', 'minhduc'] },
  { key: 'manh', name: 'Mạnh', aliases: ['manh', 'mamh', 'choe'] },
  { key: 'huy', name: 'Huy', aliases: ['huy', 'hui'] },
  { key: 'klinh', name: 'Khánh Linh', aliases: ['khanhlinh', 'klinh', 'ka', 'kl', 'khanh', 'linh'] },
  { key: 'tlinh', name: 'Trúc Linh', aliases: ['truclinh', 'tlinh', 'tl', 'truc', 'linh'] },
  { key: 'anhs', name: 'Ánh', aliases: ['anh', 'anhs', 'nanh', 'en', 'ens'] },
  { key: 'ngoc', name: 'Ngọc', aliases: ['ngoc'] },
];

export const MEMBERS: Member[] = LIST.map((m) => ({ ...m, src: file(m.key), chibiSrc: file(`${m.key}-chibi`) }));

/** Lowercase, no accents (including Vietnamese đ), letters and digits only. */
export const normalizeName = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** Letters only, repeated letters squeezed: "Aanh_99" -> "anh". */
const squeeze = (s: string): string => normalizeName(s).replace(/[0-9]/g, '').replace(/(.)\1+/g, '$1');

/** Edit distance where swapping two neighbouring letters counts as one change. */
function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

export interface MemberMatch {
  member: Member;
  /** Exact or one typo away. Weak matches only appear as options, they are never picked automatically. */
  strong: boolean;
}

/** Every friend this name could mean, best matches first. */
export function matchMembers(name: string): MemberMatch[] {
  const n = squeeze(name);
  if (n.length < 2) return [];
  const out: MemberMatch[] = [];
  for (const member of MEMBERS) {
    const variants = [...new Set([member.key, ...member.aliases].map(squeeze))].filter(Boolean);
    let best: 'strong' | 'weak' | null = null;
    for (const v of variants) {
      if (n === v || (v.length >= 4 && n.length >= 4 && distance(n, v) <= 1)) {
        best = 'strong';
        break;
      }
      if (v.length >= 3 && n.length > v.length && (n.startsWith(v) || n.endsWith(v))) best = 'weak';
    }
    if (best) out.push({ member, strong: best === 'strong' });
  }
  return out.sort((a, b) => Number(b.strong) - Number(a.strong));
}

/** The one friend to pick for this name without asking, or undefined when it is unclear. */
export function matchMember(name: string): Member | undefined {
  const m = matchMembers(name);
  const strong = m.filter((x) => x.strong);
  return strong.length === 1 ? strong[0].member : undefined;
}

export const memberByKey = (key: string): Member | undefined => MEMBERS.find((m) => m.key === key);
