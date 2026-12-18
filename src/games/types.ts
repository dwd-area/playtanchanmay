import type { ComponentType } from 'react';
import type { ThemeName } from '@/themes/ThemeProvider';
import type { Chan } from './useGame';

export interface GameViewProps<S, A> {
  state: S;
  me: string;
  players: string[];
  dispatch: (action: A) => void;
  /** Direct room messaging for high-frequency data that should not go through `reduce` (e.g. drawing strokes). */
  chan?: Chan;
  /** Display names by user id. */
  names?: Record<string, string>;
  /** Avatar value (see features/hangout/avatars.ts) by user id. */
  avatars?: Record<string, string>;
}

/** A setting the host picks before a game starts. Values are plain strings/numbers so they travel in the room message. */
export interface GameOptionDef {
  id: string;
  /** i18n key for the setting's name. */
  labelKey: string;
  default: string | number;
  choices: { value: string | number; /** i18n key, or use `text`. */ labelKey?: string; text?: string }[];
}
export type GameOptions = Record<string, string | number>;

export interface GameModule<S = any, A = any> {
  id: string;
  name: string;
  category: 'board' | 'puzzle' | 'card' | 'drawing' | 'trivia' | 'party' | 'social' | 'fortune';
  minPlayers: number;
  maxPlayers: number;
  estMinutes: number;
  /** How many seats the /demo hot-seat preview uses (default: minPlayers). */
  demoSeats?: number;
  /** Optional server-side AI persona id (see supabase/functions/_shared/personas.ts). Never a prompt. */
  aiPersona?: string;
  /** An open table: no waiting lobby and no fixed seats. Anyone in the room can act at any time (fortune tools). */
  open?: boolean;
  defaultTheme: ThemeName | 'inherit';
  /** Settings shown before the game starts (time limits, modes, …). */
  options?: GameOptionDef[];
  init(players: string[], options?: GameOptions): S;
  /** Pure and deterministic. Throw on an illegal move. */
  reduce(state: S, action: A, playerId: string): S;
  View: ComponentType<GameViewProps<S, A>>;
}
