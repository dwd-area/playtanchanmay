import { useEffect, useRef, type ReactNode } from 'react';
import { useT } from '@/i18n';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Simple dialog: Escape or a click on the backdrop closes it, focus moves in and returns to the opener. */
export function Modal({ title, onClose, children }: Props) {
  const { t } = useT();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-theme border-theme border-primary-soft bg-surface p-4 text-text shadow-theme outline-none"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-primary">{title}</h2>
          <button className="rounded-theme border-theme border-primary-soft px-2 py-1 text-sm" onClick={onClose} aria-label={t('app.close')}>
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
