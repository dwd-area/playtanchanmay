import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listMyRooms } from '@/features/rooms/api';
import { SettingsBar } from '@/components/common/SettingsBar';
import { useT } from '@/i18n';

export default function Lobby() {
  const { t } = useT();
  const [rooms, setRooms] = useState<any[]>([]);
  useEffect(() => {
    listMyRooms().then(setRooms).catch(console.error);
  }, []);
  return (
    <div className="p-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-primary">{t('lobby.title')}</h1>
        <SettingsBar />
      </div>
      {rooms.length === 0 && <p className="mt-4 text-muted">{t('lobby.empty')}</p>}
      <ul className="mt-4 space-y-2">
        {rooms.map((r) => (
          <li key={r.id}>
            <Link className="underline" to={`/room/${r.code}`}>
              {r.name} ({r.code})
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
