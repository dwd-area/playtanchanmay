import type { GameModule, GameOptionDef } from '../types';
import { ShedView } from '../cards/ShedView';
import { initState, reduceState, type CAction, type CState } from '../cards/shed';

export const commonOptions: GameOptionDef[] = [
  { id: 'games', labelKey: 'games.cards.opt.games', default: 3, choices: [{ value: 1, text: '1' }, { value: 3, text: '3' }, { value: 5, text: '5' }, { value: 0, labelKey: 'games.cards.opt.endless' }] },
  { id: 'timer', labelKey: 'games.cards.opt.timer', default: 0, choices: [{ value: 0, labelKey: 'games.cards.opt.off' }, ...[20, 30, 60].map((n) => ({ value: n * 1000, text: `${n}s` }))] },
  { id: 'hints', labelKey: 'games.cards.opt.hints', default: 3, choices: [{ value: 0, labelKey: 'games.cards.opt.off' }, { value: 3, text: '3' }, { value: 99, labelKey: 'games.cards.opt.unlimited' }] },
  { id: 'strict', labelKey: 'games.cards.opt.strict', default: 'on', choices: [{ value: 'on', labelKey: 'games.cards.opt.on' }, { value: 'off', labelKey: 'games.cards.opt.off' }] },
];

// Hands are part of the shared state, but each screen only shows its own player's cards.
export const tienlen: GameModule<CState, CAction> = {
  id: 'tienlen',
  name: 'Tiến lên',
  category: 'card',
  minPlayers: 2,
  maxPlayers: 4,
  estMinutes: 20,
  demoSeats: 4,
  defaultTheme: 'inherit',
  options: [
    { id: 'instant', labelKey: 'games.cards.opt.instant', default: 'on', choices: [{ value: 'on', labelKey: 'games.cards.opt.on' }, { value: 'off', labelKey: 'games.cards.opt.off' }] },
    ...commonOptions,
  ],
  init: (players, o) => initState('tienlen', players, o),
  reduce: reduceState,
  View: ShedView,
};
