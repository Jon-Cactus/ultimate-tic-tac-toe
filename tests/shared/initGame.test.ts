import { afterEach, describe, expect, it, vi } from 'vitest';
import { initGame } from '../../shared/gameLogic/index.js';

describe('initGame', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts with an empty 9x9 board and no moves', () => {
    const state = initGame();

    expect(state.currentMove).toBe(0);
    expect(state.activeSubBoard).toBeNull();
    expect(state.history).toHaveLength(1);
    expect(state.history[0].activeSubBoard).toBeNull();

    const board = state.history[0].board;
    expect(board).toHaveLength(9);
    for (const subBoard of board) {
      expect(subBoard).toEqual(Array(9).fill(null));
    }
  });

  it('makes the starting player the current player', () => {
    const state = initGame();
    expect(['X', 'O']).toContain(state.startingPlayer);
    expect(state.currentPlayer).toBe(state.startingPlayer);
  });

  it('picks a new starting player for every game', () => {
    const random = vi.spyOn(Math, 'random');

    random.mockReturnValue(0.1);
    expect(initGame().startingPlayer).toBe('X');

    random.mockReturnValue(0.9);
    expect(initGame().startingPlayer).toBe('O');
  });

  it('gives every game its own board, so games cannot affect each other', () => {
    const first = initGame();
    const second = initGame();

    first.history[0].board[0][0] = 'X';

    expect(second.history[0].board[0][0]).toBeNull();
    // Sub-boards within a single board must not share an array either
    expect(first.history[0].board[1][0]).toBeNull();
  });
});
