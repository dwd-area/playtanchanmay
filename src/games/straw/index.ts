import type { GameModule } from '../types';
import { init, reduce, type StrawAction, type StrawState } from './logic';
import { StrawView } from './View';

export const straw: GameModule<StrawState, StrawAction> = {
  id: 'straw',
  name: 'Rút Tăm Chịu Trận',
  category: 'fortune',
  open: true,
  minPlayers: 1,
  maxPlayers: 12,
  estMinutes: 3,
  demoSeats: 4,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: StrawView,
};
