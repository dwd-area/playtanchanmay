import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { isValidKey, normalizeKey } from '@/features/rooms/key';
import { hasPickedAvatar, loadGuestPrefs, rememberAvatar, signInGuest } from '@/features/auth/guest';
import { TurnstileBox } from '@/features/auth/TurnstileBox';
import { createRoom, joinRoom } from '@/features/rooms/api';
import { AvatarPicker } from '@/features/hangout/AvatarPicker';
import { matchMember, matchMembers } from '@/features/hangout/members';
import { memberAvatar } from '@/features/hangout/avatars';
import { SettingsBar } from '@/components/common/SettingsBar';
import { useT } from '@/i18n';

export default function Landing() {
  const nav = useNavigate();
  const invite = useParams().code?.toUpperCase().slice(0, 24) ?? '';
  const { t, tDyn } = useT();
  const [prefs] = useState(loadGuestPrefs);
  const [name, setName] = useState(prefs.name);
  const [avatar, setAvatar] = useState(prefs.avatar);
  const [colorIdx, setColorIdx] = useState(prefs.colorIdx);
  const [picked, setPicked] = useState(hasPickedAvatar);
  const candidates = matchMembers(name).map((m) => m.member.key);

  // Until the person picks an avatar themselves, a name that matches a friend uses that friend's picture.
  function changeName(v: string) {
    setName(v);
    if (picked) return;
    const m = matchMember(v);
    if (m) setAvatar(memberAvatar(m.key));
    else if (avatar.startsWith('member:')) setAvatar('cat');
  }
  function chooseAvatar(a: string) {
    setPicked(true);
    setAvatar(a);
  }
  const [code, setCode] = useState(invite);
  const [roomName, setRoomName] = useState('');
  const [roomKey, setRoomKey] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function go(mode: 'create' | 'join') {
    setBusy(true);
    setErr('');
    try {
      if (mode === 'create' && roomKey.trim() && !isValidKey(roomKey)) throw new Error('KEY_INVALID');
      await signInGuest({ name, avatar, colorIdx }, token || undefined);
      rememberAvatar(avatar, picked);
      const room =
        mode === 'create'
          ? await createRoom(roomName.trim() || t('landing.roomNameDefault', { name: name.trim() }), normalizeKey(roomKey))
          : await joinRoom(code);
      nav(`/room/${room.code}`);
    } catch (e: any) {
      const key = `errors.${e?.message}`;
      const msg = tDyn(key);
      setErr(msg === key ? t('errors.generic') : msg);
    } finally {
      setBusy(false);
    }
  }

  const input = 'w-full rounded-theme border-theme border-primary-soft bg-surface p-3 text-text';
  const btn = 'rounded-theme bg-primary px-4 py-3 font-display text-white shadow-theme disabled:opacity-50';

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <div className="flex justify-end">
        <SettingsBar />
      </div>
      <h1 className="font-display text-3xl text-primary">Playtanchanmay</h1>
      <p className="text-muted">{t('app.tagline')}</p>
      {invite && <p className="rounded-theme bg-surface-2 p-2 text-sm">{t('landing.invited', { code: invite })}</p>}
      <input className={input} placeholder={t('landing.namePlaceholder')} value={name} maxLength={24} onChange={(e) => changeName(e.target.value)} />
      <AvatarPicker avatar={avatar} colorIdx={colorIdx} matchedKeys={candidates} onAvatar={chooseAvatar} onColor={setColorIdx} />
      <TurnstileBox onToken={setToken} />
      <section className="space-y-2 rounded-theme bg-surface-2 p-3">
        <input className={input} placeholder={t('landing.roomNamePlaceholder')} value={roomName} maxLength={40} onChange={(e) => setRoomName(e.target.value)} />
        <input
          className={input}
          placeholder={t('landing.roomKeyPlaceholder')}
          value={roomKey}
          maxLength={24}
          autoCapitalize="none"
          onChange={(e) => setRoomKey(e.target.value.toUpperCase())}
        />
        <p className="text-xs text-muted">{t('landing.roomKeyHelp')}</p>
        <button className={`${btn} w-full`} disabled={busy || !name.trim()} onClick={() => go('create')}>
          {t('landing.createRoom')}
        </button>
      </section>
      <div className="flex gap-2">
        <input className={input} placeholder={t('landing.roomCodePlaceholder')} value={code} maxLength={24} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <button className={btn} disabled={busy || !name.trim() || !code} onClick={() => go('join')}>
          {t('landing.join')}
        </button>
      </div>
      {err && <p className="text-sm text-accent">{err}</p>}
    </div>
  );
}
