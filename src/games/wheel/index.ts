import type { GameModule } from '../types';
import { init, reduce, type WheelAction, type WheelState } from './logic';
import { WheelView } from './View';

export const wheel: GameModule<WheelState, WheelAction> = {
  id: 'wheel',
  name: 'Vòng Quay Ai Bao',
  category: 'fortune',
  open: true,
  minPlayers: 1,
  maxPlayers: 12,
  estMinutes: 2,
  demoSeats: 3,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: WheelView,
};
