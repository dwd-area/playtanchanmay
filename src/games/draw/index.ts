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
  options: [
    {
      id: 'time',
      labelKey: 'games.draw.opt.time',
      default: 75000,
      choices: [30, 45, 60, 75, 90, 120].map((n) => ({ value: n * 1000, text: `${n}s` })),
    },
    { id: 'rounds', labelKey: 'games.draw.opt.rounds', default: 2, choices: [1, 2, 3, 5].map((n) => ({ value: n, text: String(n) })) },
    {
      id: 'words',
      labelKey: 'games.draw.opt.words',
      default: 'choose',
      choices: ['choose', 'random', 'custom'].map((v) => ({ value: v, labelKey: `games.draw.opt.words_${v}` })),
    },
  ],
  init,
  reduce,
  View: DrawView,
};
