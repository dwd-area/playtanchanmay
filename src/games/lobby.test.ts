import { describe, expect, it } from 'vitest';
import { applyLobby, openLobby, pruneLobby } from './lobby';

const game = { id: 'g', minPlayers: 2, maxPlayers: 3 } as never;
const g = { minPlayers: 2, maxPlayers: 3 };

describe('game lobby', () => {
  it('opens with the person who picked the game', () => {
    expect(openLobby(game, 'a', { x: 1 })).toEqual({ id: 'g', seats: [], lobby: ['a'], options: { x: 1 } });
  });
  it('lets people join once, up to the maximum, and leave', () => {
    let s = openLobby(game, 'a');
    s = applyLobby(s, 'join', 'b', g);
    expect(applyLobby(s, 'join', 'b', g)).toBe(s);
    s = applyLobby(s, 'join', 'c', g);
    expect(applyLobby(s, 'join', 'd', g)).toBe(s); // full
    expect(applyLobby(s, 'leave', 'c', g).lobby).toEqual(['a', 'b']);
    expect(applyLobby(s, 'leave', 'zz', g)).toBe(s);
  });
  it('starts only with enough players, by a joined player, and seats them in join order', () => {
    let s = openLobby(game, 'a');
    expect(applyLobby(s, 'start', 'a', g)).toBe(s); // not enough
    s = applyLobby(s, 'join', 'b', g);
    expect(applyLobby(s, 'start', 'x', g)).toBe(s); // not joined
    const started = applyLobby(s, 'start', 'b', g);
    expect(started.seats).toEqual(['a', 'b']);
    expect(started.lobby).toBeUndefined();
    expect(applyLobby(started, 'join', 'c', g)).toBe(started); // no joining mid-game
  });
  it('removes people who left the room', () => {
    const s = applyLobby(openLobby(game, 'a'), 'join', 'b', g);
    expect(pruneLobby(s, ['a', 'b'])).toBe(s);
    expect(pruneLobby(s, ['a']).lobby).toEqual(['a']);
  });
});
