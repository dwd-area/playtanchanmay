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
}

export interface GameModule<S = any, A = any> {
  id: string;
  name: string;
  category: 'board' | 'puzzle' | 'card' | 'drawing' | 'trivia' | 'party' | 'social';
  minPlayers: number;
  maxPlayers: number;
  estMinutes: number;
  /** Optional server-side AI persona id (see supabase/functions/_shared/personas.ts). Never a prompt. */
  aiPersona?: string;
  defaultTheme: ThemeName | 'inherit';
  init(players: string[]): S;
  /** Pure and deterministic. Throw on an illegal move. */
  reduce(state: S, action: A, playerId: string): S;
  View: ComponentType<GameViewProps<S, A>>;
}
