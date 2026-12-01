import { useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { useT } from '@/i18n';

/** "How to play" pop-up. The text lives in i18n under games.<id>.rules (a list of steps). */
export function RulesButton({ gameId, className }: { gameId: string; className?: string }) {
  const { t, tDyn, tList } = useT();
  const [open, setOpen] = useState(false);
  const rules = (tList as (k: string) => string[])(`games.${gameId}.rules`);
  if (!rules.length) return null;
  return (
    <>
      <button
        type="button"
        className={className ?? 'rounded-theme border-theme border-primary-soft bg-surface px-2 py-1 text-sm'}
        onClick={() => setOpen(true)}
      >
        ❓ {t('games.common.howToPlay')}
      </button>
      {open && (
        <Modal title={`${tDyn(`games.${gameId}.name`)} · ${t('games.common.howToPlay')}`} onClose={() => setOpen(false)}>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            {rules.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ol>
          <button className="mt-4 rounded-theme bg-primary px-4 py-2 text-white" onClick={() => setOpen(false)}>
            {t('games.common.gotIt')}
          </button>
        </Modal>
      )}
    </>
  );
}
