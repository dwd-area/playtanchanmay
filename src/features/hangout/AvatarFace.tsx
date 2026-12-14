import { useEffect, useState } from 'react';
import { useAvatarUrl } from '@/features/avatar/useAvatarUrl';
import { parseAvatar } from './avatars';

interface Props {
  avatar: string;
  compact: boolean;
  /** Use this look instead of parsing `avatar` (the Butler). */
  custom?: { emoji: string; src?: string };
}

/** The picture part of an avatar: an animal emoji, a friend's picture or chibi, or a selfie. Pictures always jiggle (see .pt-jiggle). */
export function AvatarFace({ avatar, compact, custom }: Props) {
  const box = compact ? 'h-8 w-8' : 'h-12 w-12';
  const emoji = compact ? 'text-2xl' : 'text-4xl';
  const p = custom ? null : parseAvatar(avatar);
  const url = useAvatarUrl(p?.kind === 'custom' ? p.path : null);
  // The chibi file only exists after scripts/make-chibi.mjs ran; until then show the normal picture.
  const [chibiFailed, setChibiFailed] = useState(false);
  useEffect(() => setChibiFailed(false), [avatar]);

  if (custom) {
    return custom.src ? (
      <img src={custom.src} alt="" draggable={false} className={box} style={{ imageRendering: 'pixelated' }} />
    ) : (
      <span className={emoji}>{custom.emoji}</span>
    );
  }
  if (p?.kind === 'member') {
    const chibi = p.chibi && !chibiFailed;
    return chibi ? (
      <img src={p.chibiSrc} alt="" draggable={false} onError={() => setChibiFailed(true)} className={`${box} rounded-full object-cover pt-jiggle`} />
    ) : (
      <img src={p.src} alt="" draggable={false} className={`${box} rounded-full object-cover pt-jiggle`} />
    );
  }
  if (p?.kind === 'custom') {
    return url ? <img src={url} alt="" draggable={false} className={`${box} object-contain pt-jiggle`} /> : <span className={emoji}>🙂</span>;
  }
  return <span className={emoji}>{p?.kind === 'preset' ? p.emoji : '🙂'}</span>;
}
