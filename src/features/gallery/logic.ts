// Small pure helpers for the gallery (tested in logic.test.ts).

export function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The same photo for everyone in a room on a given day: a stable pick from the sorted ids. */
export function pickDaily(ids: string[], seed: string): string | null {
  if (!ids.length) return null;
  const sorted = [...ids].sort();
  return sorted[fnv1a(seed) % sorted.length];
}

/** Local calendar day as YYYY-MM-DD. */
export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** Safe file name: letters, numbers, dashes; accents removed; never empty. */
export function safeFileName(s: string, fallback = 'photo'): string {
  const clean = s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return clean || fallback;
}

/** "001-caption.jpg": numbered so names are unique and keep their order. */
export function photoFileName(index: number, caption: string | null, total: number): string {
  const width = Math.max(3, String(total).length);
  return `${String(index + 1).padStart(width, '0')}-${safeFileName(caption ?? '')}.jpg`;
}

/** Photo with the most reactions in total; ties go to the newest (items must be newest first). No reactions: stable daily pick. */
export function topReacted(items: { id: string; total: number }[], seed: string): string | null {
  if (!items.length) return null;
  let best = items[0];
  for (const i of items) if (i.total > best.total) best = i;
  return best.total > 0 ? best.id : pickDaily(items.map((i) => i.id), seed);
}
