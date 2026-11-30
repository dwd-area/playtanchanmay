import { describe, expect, it } from 'vitest';
import { fitWithin } from './image';

describe('fitWithin', () => {
  it('shrinks the long side to the maximum and keeps the ratio', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ w: 1600, h: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ w: 1200, h: 1600 });
  });
  it('never enlarges', () => expect(fitWithin(800, 600, 1600)).toEqual({ w: 800, h: 600 }));
  it('never returns zero', () => expect(fitWithin(10000, 1, 100).h).toBe(1));
});
