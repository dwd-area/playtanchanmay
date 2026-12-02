import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/common/Toast';
import { useT } from '@/i18n';
import { cancelRoomDelete, inviteUrl, kickMember, leaveRoom, listMembers, scheduleRoomDelete, setRoomKey, updateRoom, type MemberRow, type RoomRow } from './api';
import { listAllImages, signedUrls } from '@/features/gallery/api';
import { downloadPhotos } from '@/features/gallery/download';
import { chunk, localDay, photoFileName } from '@/features/gallery/logic';
import { RoomSettingsView } from './RoomSettingsView';
import type { Chan } from '@/games/useGame';

interface Props {
  room: RoomRow;
  meId: string;
  chan: Chan;
  onRoomChange: (r: RoomRow) => void;
  onClose: () => void;
}

/** Real data and actions for the room settings pop-up. Changes are announced to the room with tiny pings (no content). */
export function RoomSettings({ room, meId, chan, onRoomChange, onClose }: Props) {
  const { t, tDyn } = useT();
  const toast = useToast();
  const nav = useNavigate();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const url = inviteUrl(room.code);

  const refresh = () => listMembers(room.id).then(setMembers).catch(console.error);
  useEffect(() => void refresh(), [room.id]);

  const fail = (e: any) => {
    const key = `errors.${e?.message}`;
    const msg = tDyn(key);
    toast(msg === key ? t('errors.generic') : msg);
  };

  return (
    <RoomSettingsView
      room={room}
      meId={meId}
      members={members}
      inviteUrl={url}
      onClose={onClose}
      onCopy={() => {
        void navigator.clipboard?.writeText(url).catch(() => {});
        toast(t('roomSettings.linkCopied'));
      }}
      onShare={typeof navigator.share === 'function' ? () => void navigator.share({ title: room.name, url }).catch(() => {}) : undefined}
      onChangeKey={(key) =>
        setRoomKey(room.id, key)
          .then((r) => {
            onRoomChange(r);
            chan.send('room:settings', null);
            toast(t('roomSettings.keyChanged'));
          })
          .catch(fail)
      }
      onSave={(patch) =>
        updateRoom(room.id, patch)
          .then((r) => {
            onRoomChange(r);
            chan.send('room:settings', null);
            toast(t('roomSettings.saved'));
          })
          .catch(fail)
      }
      onKick={(id) =>
        kickMember(room.id, id)
          .then(() => {
            chan.send('room:kick', { userId: id });
            void refresh();
          })
          .catch(fail)
      }
      onLeave={() => leaveRoom(room.id, meId).then(() => nav('/lobby')).catch(fail)}
      onDownloadPhotos={async (progress) => {
        try {
          const rows = await listAllImages(room.id);
          if (!rows.length) return toast(t('roomSettings.noPhotos'));
          const urls = (await Promise.all(chunk(rows.map((r) => r.path), 100).map((p) => signedUrls(p)))).reduce((a, b) => ({ ...a, ...b }), {});
          await downloadPhotos(
            rows.map((r, i) => ({ name: photoFileName(i, r.caption, rows.length), url: urls[r.path] })),
            `${room.code}-${localDay()}`,
            progress
          );
        } catch (e) {
          console.error(e);
          fail(e);
        }
      }}
      onDelete={() =>
        scheduleRoomDelete(room.id)
          .then((r) => {
            onRoomChange(r);
            chan.send('room:settings', null);
            toast(t('roomSettings.deleteScheduled'));
          })
          .catch(fail)
      }
      onCancelDelete={() =>
        cancelRoomDelete(room.id)
          .then((r) => {
            onRoomChange(r);
            chan.send('room:settings', null);
            toast(t('roomSettings.deleteCancelled'));
          })
          .catch(fail)
      }
    />
  );
}
