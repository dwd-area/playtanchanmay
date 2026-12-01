import type { GameModule } from './types';
import { tictactoe } from './tictactoe';
import { connect4 } from './connect4';
import { draw } from './draw';
import { jigsaw } from './jigsaw';
import { undercover } from './undercover';
import { tienlen } from './tienlen';
import { samloc } from './samloc';

// Add new games here, one line each.
export const GAMES: GameModule[] = [tictactoe, connect4, draw, jigsaw, undercover, tienlen, samloc];
export const getGame = (id: string) => GAMES.find((g) => g.id === id);
