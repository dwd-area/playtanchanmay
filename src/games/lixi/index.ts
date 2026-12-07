import type { GameModule } from '../types';
import { init, reduce, type LixiAction, type LixiState } from './logic';
import { LixiView } from './View';

// Virtual xu, no real money. The amounts are in the shared state (dev tools could peek): fine for friends.
export const lixi: GameModule<LixiState, LixiAction> = {
  id: 'lixi',
  name: 'Thần Tài Gõ Cửa',
  category: 'fortune',
  open: true,
  minPlayers: 1,
  maxPlayers: 12,
  estMinutes: 3,
  demoSeats: 4,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: LixiView,
};
