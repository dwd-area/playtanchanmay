import type { GameModule, GameOptionDef } from '../types';
import { BaicaoView } from './View';
import { initState, reduce, type BAction, type BState } from './logic';

const opt = (id: string, labelKey: string, def: number, values: number[]): GameOptionDef => ({
  id,
  labelKey,
  default: def,
  choices: values.map((n) => (n === 0 ? { value: 0, labelKey: 'games.cards.opt.endless' } : { value: n, text: String(n) })),
});

export const baicao: GameModule<BState, BAction> = {
  id: 'baicao',
  name: 'Bài cào',
  category: 'card',
  minPlayers: 2,
  maxPlayers: 8,
  estMinutes: 15,
  demoSeats: 4,
  defaultTheme: 'inherit',
  options: [
    opt('rounds', 'games.baicao.opt.rounds', 10, [5, 10, 20, 0]),
    opt('chips', 'games.baicao.opt.chips', 1000, [500, 1000, 2000]),
    opt('minBet', 'games.baicao.opt.minBet', 10, [10, 50, 100]),
    opt('maxBet', 'games.baicao.opt.maxBet', 100, [50, 100, 200, 500]),
  ],
  init: (players, o) => initState(players, o),
  reduce,
  View: BaicaoView,
};
