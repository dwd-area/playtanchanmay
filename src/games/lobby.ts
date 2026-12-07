import type { GameModule, GameOptions } from './types';

export type LobbyOp = 'join' | 'leave' | 'start';

/** A game the room has opened. While `lobby` is set, people are joining; `start` turns the joined list into the seats. */
export interface GameSession {
  id: string;
  /** Who sits where. Fixed when the game starts, so joins and leaves do not reset the board. Empty while in the lobby. */
  seats: string[];
  /** Host's settings for this game (time limits, modes…). */
  options?: GameOptions;
  /** Present only while waiting: the people who have joined so far, in order. */
  lobby?: string[];
}

export const openLobby = (game: GameModule, host: string, options?: GameOptions): GameSession => ({
  id: game.id,
  seats: [],
  lobby: [host],
  ...(options ? { options } : {}),
});

/** An open table (see GameModule.open): running at once, nobody is seated. */
export const openTable = (game: GameModule, options?: GameOptions): GameSession => ({
  id: game.id,
  seats: [],
  ...(options ? { options } : {}),
});

/** Pure. Returns the same object when nothing changes. */
export function applyLobby(s: GameSession, op: LobbyOp, userId: string, game: Pick<GameModule, 'minPlayers' | 'maxPlayers'>): GameSession {
  if (!s.lobby) return s;
  const joined = s.lobby.includes(userId);
  switch (op) {
    case 'join':
      return joined || s.lobby.length >= game.maxPlayers ? s : { ...s, lobby: [...s.lobby, userId] };
    case 'leave':
      return joined ? { ...s, lobby: s.lobby.filter((x) => x !== userId) } : s;
    case 'start': {
      if (!joined || s.lobby.length < game.minPlayers) return s;
      const { lobby, ...rest } = s;
      return { ...rest, seats: lobby };
    }
  }
}

/** Takes people who left the room out of the lobby. */
export const pruneLobby = (s: GameSession, present: string[]): GameSession =>
  s.lobby && s.lobby.some((id) => !present.includes(id)) ? { ...s, lobby: s.lobby.filter((id) => present.includes(id)) } : s;
