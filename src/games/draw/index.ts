import type { GameModule } from '../types';
import { init, reduce, type DrawAction, type DrawState } from './logic';
import { DrawView } from './View';

// Strokes are sent over the room channel by DrawCanvas, not through the game state.
// Note: the secret word is part of the shared state, so a determined friend could peek with dev tools. Fine for friends.
export const draw: GameModule<DrawState, DrawAction> = {
  id: 'draw',
  name: 'Draw & Guess',
  category: 'drawing',
  minPlayers: 2,
  maxPlayers: 8,
  estMinutes: 15,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: DrawView,
};
