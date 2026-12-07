import type { GameModule } from '../types';
import { init, reduce, type DailyAction, type DailyState } from './logic';
import { DailyView } from './View';

export const daily: GameModule<DailyState, DailyAction> = {
  id: 'daily',
  name: 'Thầy Bói Xem Hôm Nay',
  category: 'fortune',
  open: true,
  minPlayers: 1,
  maxPlayers: 12,
  estMinutes: 2,
  demoSeats: 3,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: DailyView,
};
