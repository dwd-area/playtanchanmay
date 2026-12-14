import { useEffect, useState } from 'react';
import { OUT, renderAvatar } from './render';

const cache = new Map<string, string>();

/** A friend's picture turned into a chibi (big head, tiny body in the player's colour). Done in the browser, nothing is stored. */
export function useChibi(src: string | null, colorIdx: number): string | null {
  const key = src ? `${src}|${colorIdx}` : '';
  const [url, setUrl] = useState<string | null>(() => (key ? cache.get(key) ?? null : null));
  useEffect(() => {
    if (!src) {
      setUrl(null);
      return;
    }
    const hit = cache.get(key);
    if (hit) {
      setUrl(hit);
      return;
    }
    let live = true;
    const img = new Image();
    img.onload = () => {
      const sq = document.createElement('canvas');
      sq.width = sq.height = OUT;
      const ctx = sq.getContext('2d')!;
      // Member pictures are meant to be square; a non-square one is centre-cropped.
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, OUT, OUT);
      const out = renderAvatar(sq, 'chibi', colorIdx).toDataURL('image/png');
      cache.set(key, out);
      if (live) setUrl(out);
    };
    img.src = src;
    return () => {
      live = false;
    };
  }, [src, colorIdx]);
  return url;
}
