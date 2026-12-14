import type { GameModule } from './types';
import { tictactoe } from './tictactoe';
import { connect4 } from './connect4';
import { draw } from './draw';
import { jigsaw } from './jigsaw';
import { undercover } from './undercover';
import { tienlen } from './tienlen';
import { samloc } from './samloc';
import { baicao } from './baicao';
import { poker } from './poker';
import { wheel } from './wheel';
import { straw } from './straw';
import { ball } from './ball';
import { lixi } from './lixi';
import { daily } from './daily';
import { zodiac } from './zodiac';
import { chinese } from './chinese';
import { duyen } from './duyen';
import { identity } from './identity';

// Add new games here, one line each.
export const GAMES: GameModule[] = [tictactoe, connect4, draw, jigsaw, undercover, tienlen, samloc, baicao, poker, wheel, straw, ball, lixi, daily, zodiac, chinese, duyen, identity];
export const getGame = (id: string) => GAMES.find((g) => g.id === id);
