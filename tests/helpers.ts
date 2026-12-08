import { applyMove } from '../shared/gameLogic/index.js';
import type { Board, GameState, Player } from '../shared/interfaces.js';

export const emptyBoard = (): Board => Array.from({ length: 9 }, () => Array(9).fill(null));

export const other = (p: Player): Player => (p === 'X' ? 'O' : 'X');

/** A fresh game with a fixed starting player, so tests are deterministic. */
export function newGame(startingPlayer: Player = 'X'): GameState {
  return {
    history: [{ board: emptyBoard(), activeSubBoard: null }],
    currentMove: 0,
    activeSubBoard: null,
    startingPlayer,
    currentPlayer: startingPlayer,
  };
}

/**
 * A game whose current position is `board`. `currentMove` controls whose turn it is
 * (even = starting player), mirroring how validateMove derives the turn.
 */
export function stateFromBoard(
  board: Board,
  { activeSubBoard = null, currentMove = 0, startingPlayer = 'X' }: Partial<Pick<GameState, 'activeSubBoard' | 'currentMove' | 'startingPlayer'>> = {},
): GameState {
  const history = Array.from({ length: currentMove + 1 }, () => ({ board: emptyBoard(), activeSubBoard: null as number | null }));
  history[currentMove] = { board, activeSubBoard };
  return {
    history,
    currentMove,
    activeSubBoard,
    startingPlayer,
    currentPlayer: currentMove % 2 === 0 ? startingPlayer : other(startingPlayer),
  };
}

/** Plays a sequence of [subBoardIdx, squareIdx] moves, alternating players. Does not validate. */
export function playMoves(moves: [number, number][], startingPlayer: Player = 'X'): GameState {
  let state = newGame(startingPlayer);
  let player = startingPlayer;
  for (const [sub, square] of moves) {
    state = applyMove(state, sub, square, player);
    player = other(player);
  }
  return state;
}

/** Fills the given squares of a sub-board with a player. */
export function fill(board: Board, subBoardIdx: number, squares: number[], player: Player): Board {
  for (const sq of squares) board[subBoardIdx][sq] = player;
  return board;
}

/** A sub-board that is completely full with no three-in-a-row. */
export const DRAWN_SUB_BOARD: Board[number] = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];

/** Small deterministic PRNG (mulberry32) so "random" games are reproducible. */
export function seededRandom(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
