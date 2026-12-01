import type { GameModule } from '../types';
import { ShedView } from '../cards/ShedView';
import { initState, reduceState, type CAction, type CState } from '../cards/shed';
import { commonOptions } from '../tienlen';

export const samloc: GameModule<CState, CAction> = {
  id: 'samloc',
  name: 'Sâm lốc',
  category: 'card',
  minPlayers: 2,
  maxPlayers: 5,
  estMinutes: 15,
  demoSeats: 3,
  defaultTheme: 'inherit',
  options: commonOptions,
  init: (players, o) => initState('samloc', players, o),
  reduce: reduceState,
  View: ShedView,
};
