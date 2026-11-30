import { LANGS, useT } from '@/i18n';
import { useTheme } from '@/themes/ThemeProvider';

const btn = 'rounded-theme border-theme border-primary-soft bg-surface px-3 py-1 text-sm text-text';

/** Language, theme and light/dark switches. */
export function SettingsBar() {
  const { t, lang, setLang } = useT();
  const { theme, setTheme, mode, setMode } = useTheme();

  const nextLang = LANGS[(LANGS.findIndex((l) => l.id === lang) + 1) % LANGS.length];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className={btn} aria-label={t('settings.language')} onClick={() => setLang(nextLang.id)}>
        🌐 {lang.toUpperCase()}
      </button>
      <button className={btn} onClick={() => setTheme(theme === 'modern' ? 'retro' : 'modern')}>
        {theme === 'modern' ? t('settings.themeModern') : t('settings.themeRetro')}
      </button>
      {theme === 'modern' && (
        <button
          className={btn}
          aria-label={mode === 'light' ? t('settings.modeDark') : t('settings.modeLight')}
          onClick={() => setMode(mode === 'light' ? 'dark' : 'light')}
        >
          {mode === 'light' ? '🌙' : '☀️'}
        </button>
      )}
    </div>
  );
}
