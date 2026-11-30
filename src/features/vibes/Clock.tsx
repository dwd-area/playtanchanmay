import { useEffect, useState } from 'react';
import { useT } from '@/i18n';

/** Local clock. Re-renders twice a minute at most. */
export function Clock() {
  const { lang } = useT();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <time className="font-display text-sm tabular-nums text-text" dateTime={now.toISOString()}>
      {now.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}
    </time>
  );
}
