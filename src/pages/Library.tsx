import { GAMES } from '@/games/registry';
import { SettingsBar } from '@/components/common/SettingsBar';
import { useT } from '@/i18n';

export default function Library() {
  const { t, tDyn } = useT();
  return (
    <div className="p-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-primary">{t('library.title')}</h1>
        <SettingsBar />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {GAMES.map((g) => (
          <div key={g.id} className="rounded-theme border-theme border-primary-soft bg-surface p-4">
            <h2 className="font-display text-primary">{tDyn(`games.${g.id}.name`)}</h2>
            <p>{tDyn(`games.${g.id}.desc`)}</p>
            <p className="text-muted">
              {t('library.players', { min: g.minPlayers, max: g.maxPlayers })} · {t('library.minutes', { n: g.estMinutes })}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
