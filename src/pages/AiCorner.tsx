import { useState } from 'react';
import { askAi } from '@/features/ai/api';
import { SettingsBar } from '@/components/common/SettingsBar';
import { useT } from '@/i18n';

export default function AiCorner() {
  const { t } = useT();
  const [out, setOut] = useState('');
  return (
    <div className="p-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-primary">{t('ai.title')}</h1>
        <SettingsBar />
      </div>
      <button
        className="mt-4 rounded-theme bg-primary px-4 py-2 text-white"
        onClick={async () => {
          try {
            setOut(JSON.stringify(await askAi('challenge', {}), null, 2));
          } catch (e: any) {
            setOut(e.message);
          }
        }}
      >
        {t('ai.randomChallenge')}
      </button>
      <pre className="mt-4 whitespace-pre-wrap text-muted">{out}</pre>
    </div>
  );
}
