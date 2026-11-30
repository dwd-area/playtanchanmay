import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { colorOf, findAvatar } from './avatars';
import { X_MAX, X_MIN, ZONE_ACTIONS, ZONE_SPEED, type ZoneId } from './zones';

interface Props {
  name: string;
  avatar: string;
  colorIdx: number;
  /** Where the avatar appears (% of scene width). Walking is simulated locally, nothing else is synced. */
  spawnX: number;
  zone: ZoneId;
  isMe: boolean;
  compact: boolean;
  /** Use this look instead of looking up `avatar` (the Butler). */
  custom?: { emoji: string; src?: string };
  /** Speech bubble text (the Butler's latest reply). */
  say?: string | null;
  /** Shows a thinking bubble. */
  thinking?: boolean;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

function pickAction(zone: ZoneId): string | null {
  const pool = ZONE_ACTIONS[zone];
  let r = Math.random() * pool.reduce((sum, a) => sum + a.weight, 0);
  for (const a of pool) {
    r -= a.weight;
    if (r <= 0) return a.emoji;
  }
  return null;
}

export function PixelAvatar({ name, avatar, colorIdx, spawnX, zone, isMe, compact, custom, say, thinking }: Props) {
  const reduced = useReducedMotion();
  const [x, setX] = useState(spawnX);
  const [facing, setFacing] = useState<1 | -1>(1);
  const [moveMs, setMoveMs] = useState(0);
  const [bubble, setBubble] = useState<string | null>(null);
  const xRef = useRef(spawnX);

  useEffect(() => {
    if (reduced) return;
    let alive = true;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(() => alive && fn(), ms));
    };

    const wander = () => {
      const target = clamp(xRef.current + (Math.random() < 0.5 ? -1 : 1) * rand(8, 30), X_MIN, X_MAX);
      const distance = Math.abs(target - xRef.current);
      if (distance < 4) return later(wander, rand(800, 2000));
      const ms = (distance / ZONE_SPEED[zone]) * 1000;
      setFacing(target > xRef.current ? 1 : -1);
      setMoveMs(ms);
      setX(target);
      xRef.current = target;
      later(() => {
        setMoveMs(0);
        later(wander, rand(800, 3200));
      }, ms);
    };

    const act = () => {
      setBubble(pickAction(zone));
      later(() => {
        setBubble(null);
        later(act, rand(4000, 9000));
      }, rand(3000, 7000));
    };

    later(wander, rand(500, 2500));
    later(act, rand(2000, 6000));
    return () => {
      alive = false;
      timers.forEach(window.clearTimeout);
    };
  }, [zone, reduced]);

  const { emoji, src } = custom ?? findAvatar(avatar);
  const walking = moveMs > 0;

  return (
    <div
      className="absolute flex -translate-x-1/2 flex-col items-center"
      style={{ left: `${x}%`, bottom: '10%', transition: walking ? `left ${moveMs}ms ease-in-out` : 'none' }}
    >
      {!compact && say && (
        <span
          role="status"
          className="absolute bottom-full left-1/2 z-10 mb-1 w-max max-w-[9rem] -translate-x-1/2 rounded-theme border-theme border-primary-soft bg-surface px-2 py-1 text-xs text-text shadow-theme"
        >
          {say.length > 160 ? `${say.slice(0, 157)}…` : say}
        </span>
      )}
      {!compact && (
        <span className="mb-0.5 h-5 text-lg leading-5" aria-hidden>
          {thinking ? '💭' : bubble}
        </span>
      )}
      <span className={walking ? 'pt-bob' : undefined}>
        <span className="block" style={{ transform: `scaleX(${facing})` }} aria-hidden>
          {src ? (
            <img src={src} alt="" draggable={false} className={compact ? 'h-8 w-8' : 'h-12 w-12'} style={{ imageRendering: 'pixelated' }} />
          ) : (
            <span className={compact ? 'text-2xl' : 'text-4xl'}>{emoji}</span>
          )}
        </span>
      </span>
      <span
        className={`mt-0.5 max-w-20 truncate rounded px-1.5 text-xs text-[#2a2347] ${isMe ? 'ring-2 ring-primary' : ''}`}
        style={{ background: colorOf(colorIdx) }}
      >
        {name}
      </span>
    </div>
  );
}
