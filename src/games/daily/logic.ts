import { isDayKey } from '../fortune/daily';

export interface DailyState {
  /** Who shared today's luck: the day and the total stars (4..20). Nothing else leaves the device. */
  shared: Record<string, { day: string; stars: number }>;
}
export type DailyAction = { type: 'share'; day: string; stars: number };
export const init = (): DailyState => ({ shared: {} });

export function reduce(s: DailyState, a: DailyAction, who: string): DailyState {
  if (!isDayKey(a.day) || !Number.isInteger(a.stars) || a.stars < 4 || a.stars > 20) throw new Error('bad share');
  return { shared: { ...s.shared, [who]: { day: a.day, stars: a.stars } } };
}
