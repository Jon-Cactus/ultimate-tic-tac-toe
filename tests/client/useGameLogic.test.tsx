// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useGameLogic } from '../../src/hooks/useGameLogic.js';
import { playMoves } from '../helpers.js';

describe('useGameLogic', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Renders the hook with a known starting player. */
  function renderGame(start: 'X' | 'O' = 'X') {
    vi.spyOn(Math, 'random').mockReturnValue(start === 'X' ? 0.1 : 0.9);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    return renderHook(() => useGameLogic());
  }

  it('starts a fresh game', () => {
    const { result } = renderGame('X');

    expect(result.current.currentMove).toBe(0);
    expect(result.current.history).toHaveLength(1);
    expect(result.current.activeSubBoard).toBeNull();
    expect(result.current.gameWinner).toBeNull();
    expect(result.current.subBoardWinners).toEqual(Array(9).fill(null));
    expect(result.current.startingPlayer).toBe('X');
    expect(result.current.xIsNext).toBe(true);
  });

  it('applies a valid move and updates whose turn it is', () => {
    const { result } = renderGame('X');

    act(() => result.current.handleMove(4, 2, 'X'));

    expect(result.current.currentMove).toBe(1);
    expect(result.current.currentBoard[4][2]).toBe('X');
    expect(result.current.activeSubBoard).toBe(2);
    expect(result.current.xIsNext).toBe(false);
    expect(result.current.currentPlayer).toBe('O');
  });

  it('ignores invalid moves', () => {
    const { result } = renderGame('X');

    act(() => result.current.handleMove(4, 2, 'O')); // wrong player
    expect(result.current.currentMove).toBe(0);

    act(() => result.current.handleMove(4, 2, 'X'));
    act(() => result.current.handleMove(5, 0, 'O')); // wrong sub-board (must play in 2)
    expect(result.current.currentMove).toBe(1);
  });

  it('exposes isValidMove for the current position', () => {
    const { result } = renderGame('O');

    expect(result.current.isValidMove(0, 0, 'O')).toBe(true);
    expect(result.current.isValidMove(0, 0, 'X')).toBe(false);
  });

  it('replaces its state with one received from the server', () => {
    const { result } = renderGame('X');
    const serverState = playMoves([[0, 4], [4, 8]], 'O');

    act(() => result.current.syncState(serverState));

    expect(result.current.startingPlayer).toBe('O');
    expect(result.current.currentMove).toBe(2);
    expect(result.current.activeSubBoard).toBe(8);
    expect(result.current.currentBoard[4][8]).toBe('X');
  });

  it('starts a new game on request', () => {
    const { result } = renderGame('X');
    act(() => result.current.handleMove(0, 0, 'X'));

    act(() => result.current.handleFirstMoveSelection());

    expect(result.current.currentMove).toBe(0);
    expect(result.current.currentBoard.flat().every((c) => c === null)).toBe(true);
  });
});
