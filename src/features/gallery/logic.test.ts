import { describe, expect, it } from 'vitest';
import { chunk, localDay, photoFileName, pickDaily, safeFileName, topReacted } from './logic';

describe('pickDaily', () => {
  const ids = ['c', 'a', 'b', 'd'];
  it('is stable for the same seed, whatever the input order', () => {
    expect(pickDaily(ids, 'room:2026-12-01')).toBe(pickDaily([...ids].reverse(), 'room:2026-12-01'));
  });
  it('can differ between days and always returns one of the ids', () => {
    const picks = new Set(Array.from({ length: 30 }, (_, i) => pickDaily(ids, `room:2026-12-${i}`)));
    expect(picks.size).toBeGreaterThan(1);
    for (const p of picks) expect(ids).toContain(p);
  });
  it('returns null for an empty gallery', () => expect(pickDaily([], 'x')).toBeNull());
});

describe('helpers', () => {
  it('localDay pads month and day', () => expect(localDay(new Date(2026, 0, 5))).toBe('2026-01-05'));
  it('chunk splits evenly with a remainder', () => expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]));
  it('safeFileName strips accents and symbols', () => {
    expect(safeFileName('Bữa tối ở Đà Lạt!!')).toBe('Bua-toi-o-Da-Lat');
    expect(safeFileName('../../etc/passwd')).toBe('etc-passwd');
    expect(safeFileName('   ')).toBe('photo');
  });
  it('photoFileName numbers files', () => {
    expect(photoFileName(0, 'Sunset', 12)).toBe('001-Sunset.jpg');
    expect(photoFileName(11, null, 1200)).toBe('0012-photo.jpg');
  });
});

describe('topReacted', () => {
  it('picks most reactions, newest wins ties', () => {
    expect(topReacted([{ id: 'a', total: 2 }, { id: 'b', total: 3 }, { id: 'c', total: 3 }], 's')).toBe('b');
  });
  it('falls back to a stable pick with no reactions', () => {
    expect(topReacted([{ id: 'a', total: 0 }, { id: 'b', total: 0 }], 's')).toBe(topReacted([{ id: 'a', total: 0 }, { id: 'b', total: 0 }], 's'));
    expect(topReacted([], 's')).toBeNull();
  });
});
