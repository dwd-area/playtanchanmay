import { useEffect, useState } from 'react';
import { useToast } from '@/components/common/Toast';
import { useT } from '@/i18n';
import type { Peer } from '@/features/rooms/useRoomChannel';
import { BUTLER, BUTLER_COLOR_IDX, colorOf } from './avatars';
import { OBJECTS, type SceneObject } from './objects';
import { PixelAvatar } from './PixelAvatar';
import { DEFAULT_ZONE, ZONES, type ZoneId } from './zones';
import './hangout.css';

export interface ButlerState {
  say: string | null;
  thinking: boolean;
}

interface SceneProps {
  peers: Peer[];
  meId: string;
  /** Thin strip while a game is running: same avatars, no furniture. */
  compact: boolean;
  onMove: (zone: ZoneId) => void;
  /** The Butler mascot. Drawn locally on every screen: not a user, nothing is synced for him. */
  butler?: ButlerState;
}

export function Scene({ peers, meId, compact, onMove, butler }: SceneProps) {
  const [butlerZone, setButlerZone] = useState<ZoneId>('study');
  useEffect(() => {
    if (!butler) return;
    // He drifts between the nooks now and then, mostly staying in the study.
    const id = window.setInterval(() => setButlerZone(Math.random() < 0.65 ? 'study' : 'play'), rand(25000, 45000));
    return () => window.clearInterval(id);
  }, [!!butler]);
  return (
    <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'md:grid-cols-2'}`}>
      {ZONES.map((zone) => (
        <ZoneCard
          key={zone}
          zone={zone}
          peers={peers.filter((p) => (p.zone ?? DEFAULT_ZONE) === zone)}
          meId={meId}
          compact={compact}
          onMove={onMove}
          butler={butler && butlerZone === zone ? butler : undefined}
        />
      ))}
    </div>
  );
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);

interface ZoneCardProps {
  zone: ZoneId;
  peers: Peer[];
  meId: string;
  compact: boolean;
  onMove: (zone: ZoneId) => void;
  butler?: ButlerState;
}

function ZoneCard({ zone, peers, meId, compact, onMove, butler }: ZoneCardProps) {
  const { t, tList, tDyn } = useT();
  const toast = useToast();
  const [lampsOn, setLampsOn] = useState<Record<string, boolean>>({});
  const [mugTemp, setMugTemp] = useState(100);
  const [chalkIdx, setChalkIdx] = useState(0);
  const [popped, setPopped] = useState<string | null>(null);

  const meHere = peers.some((p) => p.userId === meId);
  const chalk = tList('objects.chalk');

  function pop(id: string) {
    setPopped(id);
    window.setTimeout(() => setPopped(null), 300);
  }

  function interact(o: SceneObject) {
    const b = o.behavior;
    if (b.type === 'randomQuip') {
      const list = tList(b.listKey);
      toast(list[Math.floor(Math.random() * list.length)] ?? '');
    } else if (b.type === 'quip') {
      toast(t(b.key));
    } else if (b.type === 'toggle') {
      const on = !(lampsOn[o.id] ?? true);
      setLampsOn((prev) => ({ ...prev, [o.id]: on }));
      toast(t(on ? b.onKey : b.offKey));
    } else {
      const temp = Math.max(20, mugTemp - 15);
      setMugTemp(temp);
      toast(t(temp > 70 ? 'objects.mug.hot' : temp > 40 ? 'objects.mug.warm' : 'objects.mug.cold', { temp }));
    }
    pop(o.id);
  }

  return (
    <section className="overflow-hidden rounded-theme border-theme border-primary-soft bg-surface shadow-theme">
      <header className="flex items-center justify-between gap-2 bg-surface-2 px-3 py-2">
        <h2 className="font-display text-sm text-primary">{t(zone === 'study' ? 'hangout.studyTitle' : 'hangout.playTitle')}</h2>
        {!compact && (
          <button
            className="rounded-theme bg-primary px-3 py-1 text-sm text-white disabled:opacity-60"
            disabled={meHere}
            onClick={() => onMove(zone)}
          >
            {meHere ? t('hangout.youAreHere') : t('hangout.sitHere')}
          </button>
        )}
      </header>

      <div className="scanlines relative overflow-hidden bg-wall" style={{ height: compact ? 96 : 224 }}>
        <div className="absolute inset-x-0 bottom-0 h-[38%] bg-floor" />

        {!compact && zone === 'study' && (
          <button
            className={`absolute left-1/2 top-3 w-40 -translate-x-1/2 rounded-theme border-theme border-primary-soft bg-surface-2 px-2 py-3 text-center text-xs text-text ${popped === 'chalk' ? 'pt-pop' : ''}`}
            aria-label={t('objects.names.chalk')}
            onClick={() => {
              const next = (chalkIdx + 1) % chalk.length;
              setChalkIdx(next);
              toast(chalk[next] ?? '');
              pop('chalk');
            }}
          >
            {chalk[chalkIdx]}
          </button>
        )}

        {!compact &&
          OBJECTS.filter((o) => o.zone === zone).map((o) => {
            const label = tDyn(`objects.names.${o.id}`);
            const style = { left: `${o.x}%`, bottom: `${o.y}%` };
            if (o.id === 'rug') {
              return (
                <button
                  key={o.id}
                  aria-label={label}
                  title={label}
                  className={`absolute h-[14%] w-[46%] -translate-x-1/2 rounded-theme bg-primary-soft/40 ${popped === o.id ? 'pt-pop' : ''}`}
                  style={style}
                  onClick={() => interact(o)}
                />
              );
            }
            const isToggle = o.behavior.type === 'toggle';
            const on = lampsOn[o.id] ?? true;
            return (
              <div key={o.id + o.x} className="absolute -translate-x-1/2" style={style}>
                {isToggle && on && (
                  <span
                    className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2"
                    style={{ background: 'radial-gradient(closest-side, var(--glow), transparent)' }}
                  />
                )}
                <button
                  aria-label={label}
                  title={label}
                  className={`relative leading-none ${popped === o.id ? 'pt-pop' : ''} ${isToggle && !on ? 'opacity-50 grayscale' : ''}`}
                  style={{ fontSize: `${o.size}rem` }}
                  onClick={() => interact(o)}
                >
                  {o.emoji}
                </button>
              </div>
            );
          })}

        {peers.map((p) => (
          <PixelAvatar
            key={p.userId}
            name={p.name}
            avatar={p.avatar}
            colorIdx={p.colorIdx}
            spawnX={p.x}
            zone={zone}
            isMe={p.userId === meId}
            compact={compact}
          />
        ))}

        {butler && (
          <PixelAvatar
            key="butler"
            name={t('chat.butler')}
            avatar="butler"
            colorIdx={BUTLER_COLOR_IDX}
            spawnX={50}
            zone={zone}
            isMe={false}
            compact={compact}
            custom={BUTLER}
            say={butler.say}
            thinking={butler.thinking}
          />
        )}
      </div>

      {!compact && (
        <footer className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 bg-surface-2 px-3 py-2 text-sm">
          {peers.length === 0 && <span className="text-muted">{t('hangout.nobody')}</span>}
          {peers.map((p) => (
            <span key={p.userId} className="flex items-center gap-1">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: colorOf(p.colorIdx) }} />
              {p.name}
            </span>
          ))}
        </footer>
      )}
    </section>
  );
}
