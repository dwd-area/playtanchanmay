import type { GameModule } from '../types';
import { init, reduce, type DuyenAction, type DuyenState } from './logic';
import { DuyenView } from './View';

export const duyen: GameModule<DuyenState, DuyenAction> = {
  id: 'duyen',
  name: 'Duyên Hay Nợ?',
  category: 'fortune',
  open: true,
  minPlayers: 2,
  maxPlayers: 12,
  estMinutes: 3,
  demoSeats: 4,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: DuyenView,
};
