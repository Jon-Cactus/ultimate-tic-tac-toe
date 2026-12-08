import type { Board, GameState, Player } from '../interfaces.js';

// Initialize a new game with fresh state
export function initGame(): GameState {
    // Build a new board and pick a starting player on every call, so each game is independent
    const emptyBoard: Board = Array.from({ length: 9 }, () => Array(9).fill(null));
    const starter: Player = Math.random() < 0.5 ? 'X' : 'O';
    return {
        history: [{
            board: emptyBoard,
            activeSubBoard: null
        }],
        currentMove: 0,
        activeSubBoard: null,
        startingPlayer: starter,
        currentPlayer: starter
    };
}
