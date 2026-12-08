import { describe, expect, it } from 'vitest';
import { applyMove } from '../../shared/gameLogic/index.js';
import { DRAWN_SUB_BOARD, emptyBoard, fill, newGame, playMoves, stateFromBoard } from '../helpers.js';

describe('applyMove', () => {
  it('places the player in the chosen square', () => {
    const next = applyMove(newGame('X'), 3, 7, 'X');
    const board = next.history[next.currentMove].board;

    expect(board[3][7]).toBe('X');
    expect(board.flat().filter(Boolean)).toHaveLength(1);
  });

  it('appends to history and advances the move counter', () => {
    const next = applyMove(newGame('X'), 0, 0, 'X');

    expect(next.currentMove).toBe(1);
    expect(next.history).toHaveLength(2);
    expect(next.history[0].board[0][0]).toBeNull(); // earlier snapshot is preserved
  });

  it('switches the current player and keeps the starting player', () => {
    const next = applyMove(newGame('O'), 0, 0, 'O');

    expect(next.currentPlayer).toBe('X');
    expect(next.startingPlayer).toBe('O');
  });

  it('does not mutate the state it was given', () => {
    const state = newGame('X');
    const snapshot = structuredClone(state);

    applyMove(state, 4, 4, 'X');

    expect(state).toEqual(snapshot);
  });

  it('sends the next player to the sub-board matching the square played', () => {
    const next = applyMove(newGame('X'), 0, 6, 'X');

    expect(next.activeSubBoard).toBe(6);
    expect(next.history[next.currentMove].activeSubBoard).toBe(6);
  });

  it('frees the next player to move anywhere if the target sub-board is already won', () => {
    const board = fill(emptyBoard(), 2, [0, 1, 2], 'O');
    const state = stateFromBoard(board, { activeSubBoard: null });

    const next = applyMove(state, 0, 2, 'X'); // square 2 points at the won sub-board 2

    expect(next.activeSubBoard).toBeNull();
  });

  it('frees the next player to move anywhere if the target sub-board is drawn', () => {
    const board = emptyBoard();
    board[2] = [...DRAWN_SUB_BOARD];
    const state = stateFromBoard(board, { activeSubBoard: null });

    expect(applyMove(state, 0, 2, 'X').activeSubBoard).toBeNull();
  });

  it('frees the next player when a move wins the sub-board it points to', () => {
    // X already has squares 0 and 1 of sub-board 2; playing square 2 wins sub-board 2
    // and would send O back into it, so O must be allowed to play anywhere instead.
    const board = fill(emptyBoard(), 2, [0, 1], 'X');
    const state = stateFromBoard(board, { activeSubBoard: 2 });

    const next = applyMove(state, 2, 2, 'X');

    expect(next.activeSubBoard).toBeNull();
  });

  it('discards "future" history when playing from an earlier move', () => {
    const played = playMoves([[0, 1], [1, 2], [2, 3]], 'X');
    const rewound = { ...played, currentMove: 1 };

    const next = applyMove(rewound, 1, 5, 'O');

    expect(next.history).toHaveLength(3);
    expect(next.currentMove).toBe(2);
    expect(next.history[2].board[1][2]).toBeNull(); // the overwritten move is gone
    expect(next.history[2].board[1][5]).toBe('O');
  });
});
