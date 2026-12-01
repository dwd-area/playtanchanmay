import { useT } from '@/i18n';
import type { GameModule, GameOptions } from './types';

export const defaultOptions = (g: GameModule): GameOptions => Object.fromEntries((g.options ?? []).map((o) => [o.id, o.default]));

/** Settings a host picks before starting a game. Renders nothing for games without options. */
export function GameOptionsForm({ game, value, onChange }: { game: GameModule; value: GameOptions; onChange: (v: GameOptions) => void }) {
  const { tDyn } = useT();
  if (!game.options?.length) return null;
  return (
    <div className="space-y-2">
      {game.options.map((o) => (
        <label key={o.id} className="flex items-center justify-between gap-3 text-sm">
          <span>{tDyn(o.labelKey)}</span>
          <select
            className="rounded-theme bg-surface-2 p-1.5"
            value={String(value[o.id] ?? o.default)}
            onChange={(e) => {
              const c = o.choices.find((x) => String(x.value) === e.target.value);
              if (c) onChange({ ...value, [o.id]: c.value });
            }}
          >
            {o.choices.map((c) => (
              <option key={String(c.value)} value={String(c.value)}>
                {c.labelKey ? tDyn(c.labelKey) : c.text}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
