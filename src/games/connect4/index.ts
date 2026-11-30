import type { GameModule } from '../types';
import { init, reduce, type C4Action, type C4State } from './logic';
import { Connect4View } from './View';

export const connect4: GameModule<C4State, C4Action> = {
  id: 'connect4',
  name: 'Connect Four',
  category: 'board',
  minPlayers: 2,
  maxPlayers: 2,
  estMinutes: 5,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: Connect4View,
};
