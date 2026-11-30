/** Room keys: 8-24 letters/numbers with single dashes between groups, case-insensitive (mirrors clean_room_key in the database). */
export const normalizeKey = (s: string) => s.trim().toUpperCase();
export const isValidKey = (s: string) => {
  const k = normalizeKey(s);
  return k.length >= 8 && k.length <= 24 && /^[A-Z0-9]+(-[A-Z0-9]+)*$/.test(k);
};
