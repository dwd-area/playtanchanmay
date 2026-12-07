import { describe, expect, it } from 'vitest';
import { FX } from './content';

// Both languages must have the same list lengths, because the code picks by index.
function shape(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(shape);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, shape(v)]));
  return typeof x;
}

describe('fortune text', () => {
  it('English and Vietnamese have the same shape', () => expect(shape(FX.vi)).toEqual(shape(FX.en)));
  it('has the list lengths the code expects', () => {
    const f = FX.en;
    expect(f.zodiac.signs).toHaveLength(12);
    expect(f.chinese.animals).toHaveLength(12);
    expect(f.chinese.elements).toHaveLength(5);
    expect(f.ball.answers).toHaveLength(20);
    expect(f.zodiac.elements).toHaveLength(4);
    expect(f.zodiac.modalities).toHaveLength(3);
    expect(f.duyen.bands).toHaveLength(4);
    for (const l of [f.daily.overall, f.daily.loveLines, f.daily.moneyLines, f.daily.workLines, f.daily.vibeLines]) expect(l.length).toBeGreaterThanOrEqual(6);
    expect(f.daily.colours).toHaveLength(8);
  });
});
