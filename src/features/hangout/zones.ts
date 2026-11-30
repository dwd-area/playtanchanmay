export type ZoneId = 'study' | 'play';
export const ZONES: ZoneId[] = ['study', 'play'];
export const DEFAULT_ZONE: ZoneId = 'play';

/** Horizontal limits for avatars, as a percentage of the scene width. */
export const X_MIN = 10;
export const X_MAX = 90;
export const randomX = () => X_MIN + Math.random() * (X_MAX - X_MIN);

/** Walking speed in % of scene width per second. The study nook is calmer. */
export const ZONE_SPEED: Record<ZoneId, number> = { study: 3, play: 8 };

export interface ZoneAction {
  emoji: string | null;
  weight: number;
}

/** Little thought bubbles an avatar shows now and then. `null` means "just standing". */
export const ZONE_ACTIONS: Record<ZoneId, ZoneAction[]> = {
  study: [
    { emoji: null, weight: 30 },
    { emoji: '🪑', weight: 25 },
    { emoji: '📖', weight: 20 },
    { emoji: '💭', weight: 10 },
    { emoji: '🙆', weight: 8 },
    { emoji: '💤', weight: 7 },
  ],
  play: [
    { emoji: null, weight: 30 },
    { emoji: '🪑', weight: 20 },
    { emoji: '🎮', weight: 25 },
    { emoji: '🕺', weight: 10 },
    { emoji: '🎵', weight: 8 },
    { emoji: '😴', weight: 7 },
  ],
};
