import { useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { supabase } from '@/lib/supabase';
import { rememberAvatar } from '@/features/auth/guest';
import { AVATARS, customAvatar, memberAvatar, parseAvatar } from '@/features/hangout/avatars';
import { MEMBERS } from '@/features/hangout/members';
import { AvatarFace } from '@/features/hangout/AvatarFace';
import { useT } from '@/i18n';
import { AVATAR_BUCKET } from './useAvatarUrl';
import { SelfieEditor } from './SelfieEditor';
import { toBlob } from './render';

interface Props {
  userId: string;
  avatar: string;
  colorIdx: number;
  onChange: (avatar: string) => void;
  onClose: () => void;
}

type Tab = 'animals' | 'friends' | 'selfie';

/** Change your avatar from inside a room. Your own choice always wins over the name-based default. */
export function AvatarEditor({ userId, avatar, colorIdx, onChange, onClose }: Props) {
  const { t, tDyn } = useT();
  const [tab, setTab] = useState<Tab>('animals');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const current = parseAvatar(avatar);
  const [friend, setFriend] = useState(current.kind === 'member' ? current.key : '');
  const [chibi, setChibi] = useState(current.kind === 'member' ? current.chibi : false);
  const [jiggle, setJiggle] = useState(current.kind === 'member' ? current.jiggle : false);
  const friendAvatar = friend ? memberAvatar(friend, { chibi, jiggle }) : '';

  async function apply(next: string) {
    setErr('');
    const { error } = await supabase.from('profiles').update({ avatar: next }).eq('id', userId);
    if (error) {
      setErr(t('errors.generic'));
      return false;
    }
    rememberAvatar(next, true);
    onChange(next);
    return true;
  }

  async function saveSelfie(canvas: HTMLCanvasElement, jiggle: boolean) {
    setBusy(true);
    setErr('');
    try {
      const { blob, ext } = await toBlob(canvas);
      const path = `${userId}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from(AVATAR_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '3600' });
      if (up.error) throw up.error;
      const old = current.kind === 'custom' ? current.path : null;
      if (await apply(customAvatar(path, jiggle))) {
        if (old && old !== path) void supabase.storage.from(AVATAR_BUCKET).remove([old]); // keep storage small
        onClose();
      } else {
        void supabase.storage.from(AVATAR_BUCKET).remove([path]);
      }
    } catch {
      setErr(t('avatarEditor.uploadFailed'));
    } finally {
      setBusy(false);
    }
  }

  const tabBtn = (id: Tab, label: string) => (
    <button
      key={id}
      type="button"
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={`rounded-theme border-theme px-3 py-1 text-sm ${tab === id ? 'border-primary bg-surface shadow-theme' : 'border-primary-soft'}`}
    >
      {label}
    </button>
  );
  const cell = (selected: boolean) =>
    `flex h-14 w-14 items-center justify-center overflow-hidden rounded-theme border-theme bg-surface text-3xl ${
      selected ? 'border-primary shadow-theme' : 'border-primary-soft'
    }`;

  return (
    <Modal title={t('avatarEditor.title')} onClose={onClose}>
      <div className="space-y-3">
        <div role="tablist" className="flex flex-wrap gap-2">
          {tabBtn('animals', t('avatarEditor.tabAnimals'))}
          {tabBtn('friends', t('avatarEditor.tabFriends'))}
          {tabBtn('selfie', t('avatarEditor.tabSelfie'))}
        </div>
        {tab === 'animals' && (
          <div className="flex flex-wrap gap-2">
            {AVATARS.map((a) => (
              <button
                key={a.id}
                type="button"
                title={tDyn(`avatars.${a.id}`)}
                aria-label={tDyn(`avatars.${a.id}`)}
                aria-pressed={current.kind === 'preset' && current.id === a.id}
                className={cell(current.kind === 'preset' && current.id === a.id)}
                onClick={async () => (await apply(a.id)) && onClose()}
              >
                {a.emoji}
              </button>
            ))}
          </div>
        )}
        {tab === 'friends' && (
          <div className="flex flex-wrap gap-2">
            {MEMBERS.map((m) => (
              <button
                key={m.key}
                type="button"
                title={m.name}
                aria-label={m.name}
                aria-pressed={friend === m.key}
                className={cell(friend === m.key)}
                onClick={() => setFriend(m.key)}
              >
                <img src={m.src} alt="" className="h-12 w-12 rounded-full object-cover" />
              </button>
            ))}
          </div>
        )}
        {tab === 'friends' && (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={chibi} onChange={(e) => setChibi(e.target.checked)} />
              {t('avatarEditor.chibi')}
            </label>
            <label className="flex items-center gap-1">
              <input type="checkbox" checked={jiggle} onChange={(e) => setJiggle(e.target.checked)} />
              {t('avatarEditor.jiggle')}
            </label>
            {friend && <AvatarFace avatar={friendAvatar} compact={false} colorIdx={colorIdx} />}
            <button
              type="button"
              disabled={!friend}
              className="rounded-theme border-theme border-primary-soft bg-primary px-3 py-1 text-white disabled:opacity-50"
              onClick={async () => (await apply(friendAvatar)) && onClose()}
            >
              {t('avatarEditor.useThis')}
            </button>
          </div>
        )}
        {tab === 'selfie' && <SelfieEditor colorIdx={colorIdx} busy={busy} onSave={saveSelfie} />}
        {err && <p role="alert" className="text-sm text-accent">{err}</p>}
      </div>
    </Modal>
  );
}
