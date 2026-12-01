import type { GameModule } from '../types';
import { init, reduce, type UAction, type UState } from './logic';
import { UndercoverView } from './View';

// Everyone's word is part of the shared state, so a determined friend could peek with dev tools. Fine for friends.
export const undercover: GameModule<UState, UAction> = {
  id: 'undercover',
  name: 'Undercover',
  category: 'party',
  minPlayers: 4,
  maxPlayers: 10,
  estMinutes: 20,
  lobby: true,
  defaultTheme: 'inherit',
  options: [
    { id: 'lang', labelKey: 'games.undercover.opt.lang', default: 'vi', choices: [{ value: 'vi', text: 'Tiếng Việt' }, { value: 'en', text: 'English' }] },
    {
      id: 'und',
      labelKey: 'games.undercover.opt.und',
      default: 'auto',
      choices: [{ value: 'auto', labelKey: 'games.undercover.opt.auto' }, { value: 1, text: '1' }, { value: 2, text: '2' }],
    },
    {
      id: 'white',
      labelKey: 'games.undercover.opt.white',
      default: 'off',
      choices: [{ value: 'off', labelKey: 'games.undercover.opt.off' }, { value: 'on', labelKey: 'games.undercover.opt.on' }],
    },
    { id: 'hint', labelKey: 'games.undercover.opt.hint', default: 30000, choices: [20, 30, 45].map((n) => ({ value: n * 1000, text: `${n}s` })) },
    { id: 'discuss', labelKey: 'games.undercover.opt.discuss', default: 120000, choices: [1, 2, 3].map((n) => ({ value: n * 60000, text: `${n} min` })) },
  ],
  init,
  reduce,
  View: UndercoverView,
};
