import { describe, expect, it } from 'vitest';
import { validateMove } from '../../shared/gameLogic/index.js';
import { DRAWN_SUB_BOARD, emptyBoard, fill, newGame, playMoves, stateFromBoard } from '../helpers.js';

describe('validateMove', () => {
  it('allows the starting player to open in any square', () => {
    const state = newGame('X');
    for (let sub = 0; sub < 9; sub++) {
      for (let sq = 0; sq < 9; sq++) {
        expect(validateMove(state, sub, sq, 'X')).toBe(true);
      }
    }
  });

  it('rejects a move from the player whose turn it is not', () => {
    expect(validateMove(newGame('X'), 0, 0, 'O')).toBe(false);
    expect(validateMove(newGame('O'), 0, 0, 'X')).toBe(false);
  });

  it('rejects a move from a spectator with no player symbol', () => {
    expect(validateMove(newGame('X'), 0, 0, null)).toBe(false);
  });

  it('alternates turns after each move', () => {
    const state = playMoves([[4, 0]], 'X'); // X plays, O must play in sub-board 0
    expect(validateMove(state, 0, 4, 'X')).toBe(false);
    expect(validateMove(state, 0, 4, 'O')).toBe(true);
  });

  it('rejects a move on a filled square', () => {
    // X: sub 0 square 0 -> O sent to sub 0, then O tries square 0 of sub 0 (taken by X)
    const state = playMoves([[0, 0]], 'X');
    expect(validateMove(state, 0, 0, 'O')).toBe(false);
  });

  it('only allows moves in the active sub-board', () => {
    const state = playMoves([[4, 2]], 'X'); // sends O to sub-board 2
    expect(state.activeSubBoard).toBe(2);

    expect(validateMove(state, 2, 0, 'O')).toBe(true);
    expect(validateMove(state, 3, 0, 'O')).toBe(false);
  });

  it('rejects moves on a sub-board that has been won', () => {
    const board = fill(emptyBoard(), 5, [0, 1, 2], 'O');
    const state = stateFromBoard(board, { activeSubBoard: null });

    expect(validateMove(state, 5, 8, 'X')).toBe(false);
    expect(validateMove(state, 6, 8, 'X')).toBe(true);
  });

  it('rejects moves on a sub-board that ended in a draw', () => {
    const board = emptyBoard();
    board[5] = [...DRAWN_SUB_BOARD];
    const state = stateFromBoard(board, { activeSubBoard: null });

    // The drawn sub-board is full anyway, but it must also count as "decided"
    expect(validateMove(state, 5, 0, 'X')).toBe(false);
  });

  it('rejects every move once the game has been won', () => {
    const board = emptyBoard();
    for (const sub of [0, 1, 2]) fill(board, sub, [0, 4, 8], 'X');
    const state = stateFromBoard(board, { activeSubBoard: null });

    expect(validateMove(state, 7, 0, 'X')).toBe(false);
    expect(validateMove(state, 7, 0, 'O')).toBe(false);
  });

  it.each([
    ['sub-board above range', 9, 0],
    ['negative sub-board', -1, 0],
    ['square above range', 0, 9],
    ['negative square', 0, -1],
    ['non-integer square', 0, 1.5],
  ])('rejects out-of-bounds input (%s)', (_name, sub, sq) => {
    // The server trusts move indices sent by clients, so validation must catch bad ones
    expect(validateMove(newGame('X'), sub, sq, 'X')).toBe(false);
  });
});
