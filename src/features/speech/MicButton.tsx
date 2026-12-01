import { useToast } from '@/components/common/Toast';
import { useT } from '@/i18n';
import { safeGet, safeSet } from '@/lib/storage';
import { useSpeech, type SpeechHandlers } from './useSpeech';

/** 🎤 plus a VI/EN switch. Renders nothing where the browser has no speech recognition. */
export function MicButton({ onFinal, onInterim, disabled }: SpeechHandlers & { disabled?: boolean }) {
  const { t, tDyn } = useT();
  const toast = useToast();
  const sp = useSpeech({
    onFinal,
    onInterim,
    onError: (code) => toast(tDyn(['not-allowed', 'service-not-allowed'].includes(code) ? 'speech.denied' : 'speech.error')),
  });
  if (!sp.supported) return null;

  function toggle() {
    if (sp.listening) return sp.stop();
    if (safeGet('pt-stt-notice') !== '1') {
      safeSet('pt-stt-notice', '1');
      toast(t('speech.notice'));
    }
    sp.start();
  }

  return (
    <span className="inline-flex shrink-0 items-center gap-1">
      <button
        type="button"
        disabled={disabled}
        aria-pressed={sp.listening}
        title={sp.listening ? t('speech.stop') : t('speech.start')}
        className={`rounded-theme border-theme px-2 disabled:opacity-50 ${sp.listening ? 'border-accent bg-primary-soft' : 'border-primary-soft'}`}
        onClick={toggle}
      >
        {sp.listening ? '⏹' : '🎤'}
      </button>
      <button
        type="button"
        disabled={sp.listening}
        title={t('speech.language')}
        className="rounded-theme border-theme border-primary-soft px-1.5 text-xs disabled:opacity-50"
        onClick={() => sp.setLang(sp.lang === 'vi' ? 'en' : 'vi')}
      >
        {sp.lang.toUpperCase()}
      </button>
    </span>
  );
}
