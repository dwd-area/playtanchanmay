import { useT } from '@/i18n';
import { AVATARS, COLORS, findAvatar, memberAvatar, parseAvatar } from './avatars';
import { memberByKey } from './members';

interface Props {
  avatar: string;
  colorIdx: number;
  /** A friend whose name matches what was typed; their picture is offered first. */
  matchedKeys?: string[];
  onAvatar: (id: string) => void;
  onColor: (idx: number) => void;
}

export function AvatarPicker({ avatar, colorIdx, matchedKeys = [], onAvatar, onColor }: Props) {
  const { t, tDyn } = useT();
  const parsed = parseAvatar(avatar);
  const matches = matchedKeys.map(memberByKey).filter((m): m is NonNullable<typeof m> => !!m);
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1 text-sm text-muted">{t('landing.pickAvatar')}</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('landing.pickAvatar')}>
          {matches.map((member) => (
            <button
              key={member.key}
              type="button"
              role="radio"
              aria-checked={parsed.kind === 'member' && parsed.key === member.key}
              aria-label={member.name}
              title={member.name}
              onClick={() => onAvatar(memberAvatar(member.key))}
              className={`flex h-12 w-12 items-center justify-center overflow-hidden rounded-theme border-theme bg-surface ${
                parsed.kind === 'member' && parsed.key === member.key ? 'border-primary shadow-theme' : 'border-primary-soft'
              }`}
            >
              <img src={member.src} alt="" className="h-10 w-10 rounded-full object-cover" />
            </button>
          ))}
          {AVATARS.map((a) => {
            const selected = parsed.kind === 'preset' && a.id === findAvatar(avatar).id;
            const label = tDyn(`avatars.${a.id}`);
            return (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={label}
                title={label}
                onClick={() => onAvatar(a.id)}
                className={`flex h-12 w-12 items-center justify-center rounded-theme border-theme bg-surface text-2xl ${
                  selected ? 'border-primary shadow-theme' : 'border-primary-soft'
                }`}
              >
                {'src' in a && a.src ? <img src={a.src as string} alt="" className="h-9 w-9" /> : a.emoji}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p className="mb-1 text-sm text-muted">{t('landing.pickColor')}</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('landing.pickColor')}>
          {COLORS.map((c, i) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={i === colorIdx}
              aria-label={`${t('landing.pickColor')} ${i + 1}`}
              onClick={() => onColor(i)}
              className={`h-8 w-8 rounded-full border-2 ${i === colorIdx ? 'border-text' : 'border-transparent'}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
