export interface ChineseState {
  /** Who -> the animal (chi 0..11) and nạp âm (0..29). Not the birth date. */
  shared: Record<string, { chi: number; napAm: number }>;
}
export type ChineseAction = { type: 'share'; chi: number; napAm: number };
export const init = (): ChineseState => ({ shared: {} });

export function reduce(s: ChineseState, a: ChineseAction, who: string): ChineseState {
  if (!Number.isInteger(a.chi) || a.chi < 0 || a.chi > 11 || !Number.isInteger(a.napAm) || a.napAm < 0 || a.napAm > 29) throw new Error('bad profile');
  return { shared: { ...s.shared, [who]: { chi: a.chi, napAm: a.napAm } } };
}
