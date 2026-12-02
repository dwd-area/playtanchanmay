import { useState } from 'react';
import { Modal } from '@/components/common/Modal';
import { useT } from '@/i18n';
import type { MemberRow, RoomRow } from './api';
import { isValidKey, normalizeKey } from './key';

export interface RoomSettingsViewProps {
  room: RoomRow;
  meId: string;
  members: MemberRow[];
  inviteUrl: string;
  onClose: () => void;
  onCopy: () => void;
  onShare?: () => void;
  onChangeKey: (key: string) => void;
  onSave: (patch: { name: string; max_players: number; locked: boolean }) => void;
  onKick: (userId: string) => void;
  onLeave: () => void;
  onDelete: () => void;
  onCancelDelete: () => void;
  /** Saves every photo of the room as a zip (progress callback). Optional: the demo has none. */
  onDownloadPhotos?: (progress: (done: number, total: number) => void) => Promise<void>;
}

/** Pure UI. The real data and calls are wired in RoomSettings.tsx; /demo uses it with fake data. */
export function RoomSettingsView(p: RoomSettingsViewProps) {
  const { t } = useT();
  const isOwner = p.room.owner_id === p.meId;
  const [name, setName] = useState(p.room.name);
  const [max, setMax] = useState(p.room.max_players);
  const [locked, setLocked] = useState(p.room.locked);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [key, setKey] = useState(p.room.code);
  const keyChanged = normalizeKey(key) !== p.room.code;
  const dirty = name.trim() !== p.room.name || max !== p.room.max_players || locked !== p.room.locked;
  const field = 'w-full rounded-theme border-theme border-primary-soft bg-surface-2 p-2';

  return (
    <Modal title={t('roomSettings.title')} onClose={p.onClose}>
      <div className="space-y-5">
        <section>
          <h3 className="mb-1 font-display text-sm text-primary">{t('roomSettings.invite')}</h3>
          <div className="flex gap-2">
            <input readOnly className={field} value={p.inviteUrl} onFocus={(e) => e.currentTarget.select()} aria-label={t('roomSettings.invite')} />
            <button className="shrink-0 rounded-theme bg-primary px-3 text-white" onClick={p.onCopy}>{t('roomSettings.copyLink')}</button>
            {p.onShare && <button className="shrink-0 rounded-theme border-theme border-primary px-3" onClick={p.onShare}>{t('roomSettings.share')}</button>}
          </div>
          <p className="mt-1 text-xs text-muted">{t('roomSettings.code', { code: p.room.code })}</p>
          {isOwner && (
            <div className="mt-2">
              <label className="block text-sm">
                {t('roomSettings.key')}
                <div className="flex gap-2">
                  <input className={field} value={key} maxLength={24} onChange={(e) => setKey(e.target.value.toUpperCase())} />
                  <button
                    className="shrink-0 rounded-theme border-theme border-primary px-3 disabled:opacity-50"
                    disabled={!keyChanged || !isValidKey(key)}
                    onClick={() => p.onChangeKey(normalizeKey(key))}
                  >
                    {t('roomSettings.changeKey')}
                  </button>
                </div>
              </label>
              <p className="mt-1 text-xs text-muted">{keyChanged && !isValidKey(key) ? t('landing.roomKeyHelp') : t('roomSettings.keyWarning')}</p>
            </div>
          )}
        </section>

        <section>
          <h3 className="mb-1 font-display text-sm text-primary">{t('roomSettings.members', { count: p.members.length, max: p.room.max_players })}</h3>
          <ul className="space-y-1">
            {p.members.map((m) => (
              <li key={m.userId} className="flex items-center justify-between gap-2">
                <span>
                  {m.name}
                  {m.userId === p.meId ? ` ${t('room.you')}` : ''}
                  {m.userId === p.room.owner_id && <span className="ml-1 text-xs text-muted">· {t('roomSettings.owner')}</span>}
                </span>
                {isOwner && m.userId !== p.meId && (
                  <button className="rounded-theme border-theme border-primary-soft px-2 py-1 text-xs" onClick={() => p.onKick(m.userId)}>
                    {t('roomSettings.kick')}
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        {isOwner && (
          <section className="space-y-2">
            <label className="block text-sm">
              {t('roomSettings.name')}
              <input className={field} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
            </label>
            <label className="block text-sm">
              {t('roomSettings.maxPlayers')}
              <select className={field} value={max} onChange={(e) => setMax(Number(e.target.value))}>
                {Array.from({ length: 9 }, (_, i) => i + 2).map((n) => (
                  <option key={n} value={n} disabled={n < p.members.length}>{n}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={locked} onChange={(e) => setLocked(e.target.checked)} />
              {t('roomSettings.lock')}
            </label>
            <button
              className="rounded-theme bg-primary px-4 py-2 text-white disabled:opacity-50"
              disabled={!dirty || !name.trim()}
              onClick={() => p.onSave({ name: name.trim(), max_players: max, locked })}
            >
              {t('roomSettings.save')}
            </button>
          </section>
        )}

        <section className="border-t border-primary-soft pt-3">
          {!isOwner && (
            <button className="rounded-theme border-theme border-primary-soft px-3 py-2" onClick={p.onLeave}>
              {t('roomSettings.leave')}
            </button>
          )}
          {isOwner && p.room.delete_after && (
            <div className="space-y-2">
              <p className="text-sm text-accent">{t('roomSettings.deleteOn', { date: new Date(p.room.delete_after).toLocaleString() })}</p>
              <button className="rounded-theme border-theme border-primary-soft px-3 py-2" onClick={p.onCancelDelete}>{t('roomSettings.cancelDelete')}</button>
            </div>
          )}
          {isOwner && !p.room.delete_after && !confirmDelete && (
            <button className="rounded-theme border-theme border-accent px-3 py-2 text-accent" onClick={() => setConfirmDelete(true)}>
              {t('roomSettings.delete')}
            </button>
          )}
          {isOwner && !p.room.delete_after && confirmDelete && (
            <div className="space-y-2">
              <p className="text-sm">{t('roomSettings.deleteWarning')}</p>
              {p.onDownloadPhotos && (
                <button
                  className="rounded-theme border-theme border-primary-soft px-3 py-2 text-sm disabled:opacity-50"
                  disabled={saving !== null}
                  onClick={() => {
                    setSaving('…');
                    p.onDownloadPhotos!((d, n) => setSaving(`${d}/${n}`)).finally(() => setSaving(null));
                  }}
                >
                  ⬇ {saving ? t('roomSettings.savingPhotos', { progress: saving }) : t('roomSettings.savePhotosFirst')}
                </button>
              )}
              <div className="flex gap-2">
                <button className="rounded-theme bg-accent px-3 py-2 text-white" onClick={() => { setConfirmDelete(false); p.onDelete(); }}>{t('roomSettings.confirmDelete')}</button>
                <button className="rounded-theme border-theme border-primary-soft px-3 py-2" onClick={() => setConfirmDelete(false)}>{t('roomSettings.cancel')}</button>
              </div>
            </div>
          )}
        </section>
      </div>
    </Modal>
  );
}
