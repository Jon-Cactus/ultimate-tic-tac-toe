import { describe, expect, it } from 'vitest';
import { applyMove, calculateWinner, validateMove } from '../../shared/gameLogic/index.js';
import type { GameState, Player } from '../../shared/interfaces.js';
import { newGame, other, playMoves, seededRandom } from '../helpers.js';

function legalMoves(state: GameState, player: Player): [number, number][] {
  const moves: [number, number][] = [];
  for (let sub = 0; sub < 9; sub++) {
    for (let sq = 0; sq < 9; sq++) {
      if (validateMove(state, sub, sq, player)) moves.push([sub, sq]);
    }
  }
  return moves;
}

describe('full games', () => {
  it('plays a scripted game to a win for X', () => {
    // X wins sub-boards 0, 4 and 8 (a diagonal of the big board). Each move [sub, square]
    // sends the opponent to sub-board `square`, so O's replies keep sending X back.
    const moves: [number, number][] = [
      // X takes the top row of sub-board 0
      [0, 1], [1, 0], [0, 2], [2, 0], [0, 0],
      // O was sent to the won sub-board 0, so O may play anywhere: O sends X to 4
      [5, 4],
      // X takes the top row of sub-board 4
      [4, 1], [1, 4], [4, 2], [2, 4], [4, 0],
      // O is free again and sends X to 8
      [7, 8],
      // X takes the middle row of sub-board 8, completing the 0-4-8 diagonal
      [8, 3], [3, 8], [8, 5], [5, 8], [8, 4],
    ];

    let state = newGame('X');
    let player: Player = 'X';
    for (const [sub, sq] of moves) {
      expect(validateMove(state, sub, sq, player), `move ${sub},${sq} by ${player}`).toBe(true);
      state = applyMove(state, sub, sq, player);
      player = other(player);
    }

    const { gameWinner, subBoardWinners } = calculateWinner(state.history[state.currentMove].board);
    expect(subBoardWinners[0]).toBe('X');
    expect(subBoardWinners[4]).toBe('X');
    expect(subBoardWinners[8]).toBe('X');
    expect(gameWinner).toBe('X');
    expect(legalMoves(state, player)).toHaveLength(0);
  });

  it('never gets stuck: every random game ends in a win or a draw within 81 moves', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const random = seededRandom(seed);
      let player: Player = random() < 0.5 ? 'X' : 'O';
      let state = newGame(player);

      while (true) {
        const board = state.history[state.currentMove].board;
        const { gameWinner } = calculateWinner(board);

        // One mark per move, and the move counter agrees with history
        expect(board.flat().filter(Boolean)).toHaveLength(state.currentMove);
        expect(state.history).toHaveLength(state.currentMove + 1);

        const moves = legalMoves(state, player);
        if (gameWinner) {
          expect(moves, `seed ${seed}: moves allowed after game ended`).toHaveLength(0);
          break;
        }
        // If nobody has won yet, there must be somewhere to play
        expect(moves.length, `seed ${seed}: no legal moves but no winner`).toBeGreaterThan(0);
        // The other player can never move out of turn
        expect(legalMoves(state, other(player))).toHaveLength(0);

        const [sub, sq] = moves[Math.floor(random() * moves.length)];
        state = applyMove(state, sub, sq, player);
        expect(state.currentPlayer).toBe(other(player));
        player = other(player);

        expect(state.currentMove).toBeLessThanOrEqual(81);
      }
    }
  }, 30_000);

  it('builds the same state no matter who starts, apart from the symbols', () => {
    const asX = playMoves([[4, 4], [4, 0], [0, 4]], 'X');
    const asO = playMoves([[4, 4], [4, 0], [0, 4]], 'O');

    const swap = (c: Player | null) => (c === null ? null : other(c));
    const swapped = asO.history[3].board.map((sub) => sub.map(swap));
    expect(swapped).toEqual(asX.history[3].board);
    expect(asO.activeSubBoard).toBe(asX.activeSubBoard);
  });
});
