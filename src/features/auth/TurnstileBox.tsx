import { Turnstile } from '@marsidev/react-turnstile';

const SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined) ?? '';
// Cloudflare's test keys start with 1x, 2x or 3x and then zeros. They only show a fake "Success" box, so they are not shown at all.
const isTestKey = /^[123]x0+/.test(SITE_KEY);

/** The bot check only appears once a real site key is set in VITE_TURNSTILE_SITE_KEY. */
export function TurnstileBox({ onToken }: { onToken: (t: string) => void }) {
  if (!SITE_KEY || isTestKey) return null;
  return <Turnstile siteKey={SITE_KEY} onSuccess={onToken} />;
}
