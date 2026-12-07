import type { GameModule } from '../types';
import { init, reduce, type ZodiacAction, type ZodiacState } from './logic';
import { ZodiacView } from './View';

export const zodiac: GameModule<ZodiacState, ZodiacAction> = {
  id: 'zodiac',
  name: 'Sao Nào Là Sao Của Tui?',
  category: 'fortune',
  open: true,
  minPlayers: 1,
  maxPlayers: 12,
  estMinutes: 2,
  demoSeats: 3,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: ZodiacView,
};
