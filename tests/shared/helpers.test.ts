import { describe, expect, it } from 'vitest';
import { calculateWinner, getMoveCoordinates } from '../../shared/gameLogic/index.js';
import { DRAWN_SUB_BOARD, emptyBoard, fill } from '../helpers.js';

describe('calculateWinner', () => {
  it('reports no winners on an empty board', () => {
    const { gameWinner, subBoardWinners } = calculateWinner(emptyBoard());
    expect(gameWinner).toBeNull();
    expect(subBoardWinners).toEqual(Array(9).fill(null));
  });

  it.each([
    ['top row', [0, 1, 2]],
    ['middle row', [3, 4, 5]],
    ['bottom row', [6, 7, 8]],
    ['left column', [0, 3, 6]],
    ['middle column', [1, 4, 7]],
    ['right column', [2, 5, 8]],
    ['diagonal', [0, 4, 8]],
    ['anti-diagonal', [2, 4, 6]],
  ])('detects a sub-board won by the %s', (_name, line) => {
    const board = fill(emptyBoard(), 4, line, 'O');
    const { subBoardWinners, gameWinner } = calculateWinner(board);

    expect(subBoardWinners[4]).toBe('O');
    expect(subBoardWinners.filter((w) => w !== null)).toHaveLength(1);
    expect(gameWinner).toBeNull();
  });

  it('does not award a sub-board for two in a row', () => {
    const board = fill(emptyBoard(), 0, [0, 1], 'X');
    expect(calculateWinner(board).subBoardWinners[0]).toBeNull();
  });

  it('marks a full sub-board with no line as a draw', () => {
    const board = emptyBoard();
    board[2] = [...DRAWN_SUB_BOARD];
    expect(calculateWinner(board).subBoardWinners[2]).toBe('draw');
  });

  it('awards the game for three won sub-boards in a row', () => {
    const board = emptyBoard();
    for (const sub of [0, 4, 8]) fill(board, sub, [0, 1, 2], 'X');

    expect(calculateWinner(board).gameWinner).toBe('X');
  });

  it('does not count drawn sub-boards toward a game win', () => {
    const board = emptyBoard();
    board[0] = [...DRAWN_SUB_BOARD];
    board[1] = [...DRAWN_SUB_BOARD];
    board[2] = [...DRAWN_SUB_BOARD];

    expect(calculateWinner(board).gameWinner).toBeNull();
  });

  it('declares the game a draw when every sub-board is decided with no winning line', () => {
    // X O X
    // X O O
    // O X X   (pattern of sub-board winners, no three in a row)
    const pattern = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'] as const;
    const board = emptyBoard();
    pattern.forEach((player, sub) => fill(board, sub, [0, 1, 2], player));

    expect(calculateWinner(board).gameWinner).toBe('draw');
  });
});

describe('getMoveCoordinates', () => {
  it('returns null when there is no previous board', () => {
    expect(getMoveCoordinates(undefined, emptyBoard())).toBeNull();
  });

  it('returns 1-based [subBoard, square] coordinates of the changed square', () => {
    const prev = emptyBoard();
    const curr = emptyBoard();
    curr[3][7] = 'X';

    expect(getMoveCoordinates(prev, curr)).toEqual([4, 8]);
  });

  it('returns null when nothing changed', () => {
    expect(getMoveCoordinates(emptyBoard(), emptyBoard())).toBeNull();
  });
});
