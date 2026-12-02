import type { GameModule } from '../types';
import { PokerView } from './View';
import { initState, reduce, type PAction, type PState } from './logic';

const num = (id: string, labelKey: string, def: number, values: number[], text?: (n: number) => string) => ({
  id,
  labelKey,
  default: def,
  choices: values.map((n) => (n === 0 ? { value: 0, labelKey: 'games.cards.opt.endless' } : { value: n, text: text ? text(n) : String(n) })),
});

// Hole cards live in the shared state, but each screen shows only its own player's cards (folded cards are never shown).
export const poker: GameModule<PState, PAction> = {
  id: 'poker',
  name: 'Poker',
  category: 'card',
  minPlayers: 2,
  maxPlayers: 8,
  estMinutes: 30,
  demoSeats: 4,
  defaultTheme: 'inherit',
  options: [
    num('chips', 'games.poker.opt.chips', 1000, [1000, 2000, 5000]),
    num('blind', 'games.poker.opt.blind', 10, [10, 25, 50], (n) => `${n}/${n * 2}`),
    num('hands', 'games.poker.opt.hands', 10, [10, 20, 0]),
    { id: 'timer', labelKey: 'games.cards.opt.timer', default: 0, choices: [{ value: 0, labelKey: 'games.cards.opt.off' }, ...[20, 30, 60].map((n) => ({ value: n * 1000, text: `${n}s` }))] },
    { id: 'hints', labelKey: 'games.cards.opt.hints', default: 3, choices: [{ value: 0, labelKey: 'games.cards.opt.off' }, { value: 3, text: '3' }, { value: 99, labelKey: 'games.cards.opt.unlimited' }] },
  ],
  init: (players, o) => initState(players, o),
  reduce,
  View: PokerView,
};
