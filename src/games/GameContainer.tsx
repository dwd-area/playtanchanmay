import { useTheme } from '@/themes/ThemeProvider';
import type { GameOptions } from './types';
import type { Peer } from '@/features/rooms/useRoomChannel';
import type { GameModule } from './types';
import { useGame, type Chan } from './useGame';

interface Props {
  game: GameModule;
  me: string;
  players: string[];
  peers: Peer[];
  chan: Chan;
  themeOverride?: 'modern' | 'retro';
  options?: GameOptions;
}

export function GameContainer({ game, me, players, peers, chan, themeOverride, options }: Props) {
  const { theme, mode } = useTheme();
  const effective = themeOverride ?? (game.defaultTheme === 'inherit' ? theme : game.defaultTheme);
  const { state, dispatch } = useGame(game, chan, peers, me, players, options);
  const View = game.View;
  const names = Object.fromEntries(peers.map((p) => [p.userId, p.name]));
  const avatars = Object.fromEntries(peers.map((p) => [p.userId, p.avatar]));

  return (
    <div data-theme={effective} data-mode={mode} className="relative mt-4 rounded-theme bg-surface p-4 text-text">
      <View state={state} me={me} players={players} dispatch={dispatch} chan={chan} names={names} avatars={avatars} />
    </div>
  );
}
