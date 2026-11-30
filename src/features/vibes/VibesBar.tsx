import { useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n';
import { safeGet, safeSet } from '@/lib/storage';
import { Clock } from './Clock';
import { createEngine } from './engine';
import { VIBES } from './vibes';

const bool = (v: string | null, fallback: boolean) => (v === null ? fallback : v === '1');

/** Music picker, volume and optional clock. Choices stay in this browser only. Sound starts after a click (browser rule). */
export function VibesBar() {
  const { t, tDyn } = useT();
  const engine = useRef<ReturnType<typeof createEngine>>();
  const [vibe, setVibe] = useState<string>(() => {
    const v = safeGet('pt-vibe');
    return VIBES.some((x) => x.id === v) ? (v as string) : '';
  });
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(() => {
    const v = Number(safeGet('pt-volume'));
    return Number.isFinite(v) && safeGet('pt-volume') !== null ? Math.max(0, Math.min(1, v)) : 0.5;
  });
  const [clock, setClock] = useState(() => bool(safeGet('pt-clock'), true));

  const get = () => (engine.current ??= createEngine());
  useEffect(() => () => engine.current?.dispose(), []);
  useEffect(() => engine.current?.setVolume(volume), [volume]);

  function start(id: string) {
    const def = VIBES.find((v) => v.id === id);
    if (!def) return;
    const e = get();
    e.setVolume(volume);
    e.play(def);
    setPlaying(true);
  }

  function choose(id: string) {
    setVibe(id);
    safeSet('pt-vibe', id);
    if (!id) {
      engine.current?.stop();
      setPlaying(false);
    } else start(id);
  }

  function toggle() {
    if (!vibe) return;
    if (playing) {
      engine.current?.stop();
      setPlaying(false);
    } else start(vibe);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button
        className="rounded-theme border-theme border-primary-soft bg-surface px-2 py-1 disabled:opacity-50"
        disabled={!vibe}
        aria-pressed={playing}
        aria-label={playing ? t('vibes.pause') : t('vibes.play')}
        title={playing ? t('vibes.pause') : t('vibes.play')}
        onClick={toggle}
      >
        {playing ? '⏸' : '🎵'}
      </button>
      <select
        className="rounded-theme border-theme border-primary-soft bg-surface px-2 py-1"
        aria-label={t('vibes.title')}
        value={vibe}
        onChange={(e) => choose(e.target.value)}
      >
        <option value="">{t('vibes.off')}</option>
        {VIBES.map((v) => (
          <option key={v.id} value={v.id}>
            {tDyn(`vibes.names.${v.id}`)}
          </option>
        ))}
      </select>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={volume}
        aria-label={t('vibes.volume')}
        className="w-20"
        onChange={(e) => {
          const v = Number(e.target.value);
          setVolume(v);
          safeSet('pt-volume', String(v));
        }}
      />
      <button
        className="rounded-theme border-theme border-primary-soft bg-surface px-2 py-1"
        aria-pressed={clock}
        title={t('vibes.clock')}
        aria-label={t('vibes.clock')}
        onClick={() => {
          setClock(!clock);
          safeSet('pt-clock', clock ? '0' : '1');
        }}
      >
        🕒
      </button>
      {clock && <Clock />}
    </div>
  );
}
