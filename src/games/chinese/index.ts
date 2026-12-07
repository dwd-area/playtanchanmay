import type { GameModule } from '../types';
import { init, reduce, type ChineseAction, type ChineseState } from './logic';
import { ChineseView } from './View';

export const chinese: GameModule<ChineseState, ChineseAction> = {
  id: 'chinese',
  name: 'Tuổi Gì Mà Ngầu Vậy?',
  category: 'fortune',
  open: true,
  minPlayers: 1,
  maxPlayers: 12,
  estMinutes: 2,
  demoSeats: 3,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: ChineseView,
};
