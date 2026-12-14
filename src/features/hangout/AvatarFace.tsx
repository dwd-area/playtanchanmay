import { useAvatarUrl } from '@/features/avatar/useAvatarUrl';
import { useChibi } from '@/features/avatar/useChibi';
import { parseAvatar } from './avatars';

interface Props {
  avatar: string;
  compact: boolean;
  colorIdx?: number;
  /** Use this look instead of parsing `avatar` (the Butler). */
  custom?: { emoji: string; src?: string };
}

/** The picture part of an avatar: an animal emoji, a friend's picture, or a selfie (which may jiggle). */
export function AvatarFace({ avatar, compact, colorIdx = 0, custom }: Props) {
  const box = compact ? 'h-8 w-8' : 'h-12 w-12';
  const emoji = compact ? 'text-2xl' : 'text-4xl';
  const p = custom ? null : parseAvatar(avatar);
  const url = useAvatarUrl(p?.kind === 'custom' ? p.path : null);
  const chibi = useChibi(p?.kind === 'member' && p.chibi ? p.src : null, colorIdx);

  if (custom) {
    return custom.src ? (
      <img src={custom.src} alt="" draggable={false} className={box} style={{ imageRendering: 'pixelated' }} />
    ) : (
      <span className={emoji}>{custom.emoji}</span>
    );
  }
  if (p?.kind === 'member') {
    const wobble = p.jiggle ? 'pt-jiggle' : '';
    if (p.chibi) {
      return chibi ? (
        <img src={chibi} alt="" draggable={false} className={`${box} object-contain ${wobble}`} />
      ) : (
        <img src={p.src} alt="" draggable={false} className={`${box} rounded-full object-cover`} />
      );
    }
    return <img src={p.src} alt="" draggable={false} className={`${box} rounded-full object-cover ${wobble}`} />;
  }
  if (p?.kind === 'custom') {
    return url ? (
      <img src={url} alt="" draggable={false} className={`${box} object-contain ${p.jiggle ? 'pt-jiggle' : ''}`} />
    ) : (
      <span className={emoji}>🙂</span>
    );
  }
  return <span className={emoji}>{p?.kind === 'preset' ? p.emoji : '🙂'}</span>;
}
