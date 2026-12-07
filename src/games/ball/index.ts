import type { GameModule } from '../types';
import { init, reduce, type BallAction, type BallState } from './logic';
import { BallView } from './View';

export const ball: GameModule<BallState, BallAction> = {
  id: 'ball',
  name: 'Quả Cầu Biết Tuốt',
  category: 'fortune',
  open: true,
  minPlayers: 1,
  maxPlayers: 12,
  estMinutes: 2,
  demoSeats: 3,
  defaultTheme: 'inherit',
  init,
  reduce,
  View: BallView,
};
