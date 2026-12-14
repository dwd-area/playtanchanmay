import type { GameModule } from '../types';
import { init, MAX_PLAYERS, MIN_PLAYERS, MODE_LIST, reduce, type IAction, type IState } from './logic';
import { IdentityView } from './View';

// Everyone's identity is part of the shared state, so a determined friend could peek with dev tools. Fine for friends.
export const identity: GameModule<IState, IAction> = {
  id: 'identity',
  name: 'Tôi, Bạn và Người Lạ Ơi',
  category: 'social',
  minPlayers: MIN_PLAYERS,
  maxPlayers: MAX_PLAYERS,
  demoSeats: MAX_PLAYERS,
  estMinutes: 18,
  defaultTheme: 'inherit',
  options: [
    { id: 'debate', labelKey: 'games.identity.opt.debate', default: 240000, choices: [3, 4].map((n) => ({ value: n * 60000, text: `${n} min` })) },
    {
      id: 'mode',
      labelKey: 'games.identity.opt.mode',
      default: 'random',
      choices: [{ value: 'random', labelKey: 'games.identity.opt.random' }, ...MODE_LIST.map((m) => ({ value: m, text: m }))],
    },
  ],
  init,
  reduce,
  View: IdentityView,
};
