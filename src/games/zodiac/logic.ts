export interface ZodiacState {
  /** Who -> Western sign index (0..11). Only the sign is shared, never the birthday. */
  signs: Record<string, number>;
}
export type ZodiacAction = { type: 'share'; sign: number };
export const init = (): ZodiacState => ({ signs: {} });

export function reduce(s: ZodiacState, a: ZodiacAction, who: string): ZodiacState {
  if (!Number.isInteger(a.sign) || a.sign < 0 || a.sign > 11) throw new Error('bad sign');
  return { signs: { ...s.signs, [who]: a.sign } };
}
