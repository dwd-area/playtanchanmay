import type { GameModule } from './types';
import { tictactoe } from './tictactoe';
import { connect4 } from './connect4';

// Add new games here, one line each.
export const GAMES: GameModule[] = [tictactoe, connect4];
export const getGame = (id: string) => GAMES.find((g) => g.id === id);
