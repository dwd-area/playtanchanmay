import type { GameModule } from '../types';
import { init, reduce, type JigsawAction, type JigsawState } from './logic';
import { JigsawView } from './View';

// Cooperative. Drops go through the game state; live dragging is shown to others with small 'jig:drag' messages.
// The picture is a generated placeholder (see art.ts); swap in real photos later.
export const jigsaw: GameModule<JigsawState, JigsawAction> = {
  id: 'jigsaw',
  name: 'Jigsaw',
  category: 'puzzle',
  minPlayers: 1,
  maxPlayers: 10,
  estMinutes: 10,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: JigsawView,
};
