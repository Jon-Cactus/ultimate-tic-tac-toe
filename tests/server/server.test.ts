import type { AddressInfo } from 'net';
import { io as connect, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGameServer } from '../../server/src/app.js';
import type { GameState, Player } from '../../shared/interfaces.js';
import { other } from '../helpers.js';

type GameServer = ReturnType<typeof createGameServer>;

let gameServer: GameServer;
let url: string;
const clients: Socket[] = [];

/** Resolves with the next payload for `event` on `socket`, or rejects after a timeout. */
function nextEvent<T = unknown>(socket: Socket, event: string, timeoutMs = 1000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for "${event}"`)), timeoutMs);
    socket.once(event, (data: T) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

/** Resolves true if `event` is NOT received within `ms`. */
function noEvent(socket: Socket, event: string, ms = 150): Promise<boolean> {
  return new Promise((resolve) => {
    const handler = () => resolve(false);
    socket.once(event, handler);
    setTimeout(() => {
      socket.off(event, handler);
      resolve(true);
    }, ms);
  });
}

async function newClient(): Promise<Socket> {
  const socket = connect(url, { transports: ['websocket'], forceNew: true });
  clients.push(socket);
  await nextEvent(socket, 'connect');
  return socket;
}

/** Creates a room with a host and a guest, both past the lobby. */
async function startRoom() {
  const host = await newClient();
  const guest = await newClient();

  const hostStart = nextEvent<GameState>(host, 'startGame');
  const created = await host.emitWithAck('createGame');
  await hostStart;

  const guestStart = nextEvent<GameState>(guest, 'startGame');
  const joined = await guest.emitWithAck('joinGame', { roomId: created.roomId });
  const state = await guestStart;

  const players: Record<Player, Socket> = {
    [created.player as Player]: host,
    [joined.player as Player]: guest,
  } as Record<Player, Socket>;

  return { host, guest, roomId: created.roomId as string, state, players };
}

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  gameServer = createGameServer('*');
  await new Promise<void>((resolve) => gameServer.server.listen(0, '127.0.0.1', resolve));
  const { port } = gameServer.server.address() as AddressInfo;
  url = `http://127.0.0.1:${port}`;
});

afterEach(async () => {
  for (const socket of clients.splice(0)) socket.disconnect();
  await new Promise<void>((resolve) => gameServer.io.close(() => resolve()));
  vi.restoreAllMocks();
});

describe('lobby', () => {
  it('creates a room with a 6-character code and sends the host the initial state', async () => {
    const host = await newClient();
    const startGame = nextEvent<GameState>(host, 'startGame');

    const { roomId, player } = await host.emitWithAck('createGame');
    const state = await startGame;

    expect(roomId).toMatch(/^[a-z0-9]{6}$/);
    expect(player).toBe(state.startingPlayer);
    expect(state.currentMove).toBe(0);
  });

  it('assigns the guest the opposite symbol and notifies the host', async () => {
    const host = await newClient();
    const guest = await newClient();
    const { roomId, player: hostPlayer } = await host.emitWithAck('createGame');

    const guestJoined = nextEvent(host, 'guestJoined');
    const { player: guestPlayer } = await guest.emitWithAck('joinGame', { roomId });

    await expect(guestJoined).resolves.toBeUndefined();
    expect(guestPlayer).toBe(other(hostPlayer));
  });

  it('returns an error when joining a room that does not exist', async () => {
    const guest = await newClient();
    const reply = await guest.emitWithAck('joinGame', { roomId: 'nope00' });
    expect(reply).toEqual({ error: 'Room not found' });
  });

  it('keeps rooms separate', async () => {
    const a = await startRoom();
    const b = await startRoom();
    expect(a.roomId).not.toBe(b.roomId);

    const start = a.state.startingPlayer;
    const bMoves = noEvent(b.host, 'moveMade');
    a.players[start].emit('makeMove', { roomId: a.roomId, subBoardIdx: 0, squareIdx: 0, player: start });
    await nextEvent(a.host, 'moveMade');

    expect(await bMoves).toBe(true);
  });

  it('returns the current state from getState', async () => {
    const { host, roomId, state } = await startRoom();
    const reply = await host.emitWithAck('getState', { roomId });
    expect(reply).toEqual(state);
  });
});

describe('moves', () => {
  it('broadcasts a valid move to both players', async () => {
    const { host, guest, roomId, state, players } = await startRoom();
    const p = state.startingPlayer;

    const hostSees = nextEvent<GameState>(host, 'moveMade');
    const guestSees = nextEvent<GameState>(guest, 'moveMade');
    players[p].emit('makeMove', { roomId, subBoardIdx: 4, squareIdx: 7, player: p });

    const [a, b] = await Promise.all([hostSees, guestSees]);
    expect(a).toEqual(b);
    expect(a.currentMove).toBe(1);
    expect(a.history[1].board[4][7]).toBe(p);
    expect(a.activeSubBoard).toBe(7);
  });

  it('ignores a move made out of turn', async () => {
    const { host, roomId, state, players } = await startRoom();
    const p = state.startingPlayer;

    const quiet = noEvent(host, 'moveMade');
    players[other(p)].emit('makeMove', { roomId, subBoardIdx: 0, squareIdx: 0, player: other(p) });
    expect(await quiet).toBe(true);
  });

  it('ignores out-of-bounds moves instead of corrupting the board', async () => {
    const { host, roomId, state, players } = await startRoom();
    const p = state.startingPlayer;

    const quiet = noEvent(host, 'moveMade');
    players[p].emit('makeMove', { roomId, subBoardIdx: 0, squareIdx: 42, player: p });
    expect(await quiet).toBe(true);

    const current: GameState = await host.emitWithAck('getState', { roomId });
    expect(current.history[0].board[0]).toHaveLength(9);
  });
});

describe('undo', () => {
  async function roomWithOneMove() {
    const room = await startRoom();
    const p = room.state.startingPlayer;
    const moved = nextEvent<GameState>(room.host, 'moveMade');
    room.players[p].emit('makeMove', { roomId: room.roomId, subBoardIdx: 4, squareIdx: 2, player: p });
    await moved;
    return room;
  }

  it('notifies the other player when one player asks to undo', async () => {
    const { host, guest, roomId } = await roomWithOneMove();

    const guestNotified = nextEvent(guest, 'undoRequested');
    const noUndo = noEvent(host, 'undoAccepted');
    host.emit('undoRequested', { roomId });

    await expect(guestNotified).resolves.toBeUndefined();
    expect(await noUndo).toBe(true);
  });

  it('does not undo when the same player asks twice', async () => {
    const { host, roomId } = await roomWithOneMove();

    const noUndo = noEvent(host, 'undoAccepted', 250);
    host.emit('undoRequested', { roomId });
    host.emit('undoRequested', { roomId });

    expect(await noUndo).toBe(true);
  });

  it('reverts the last move once both players agree', async () => {
    const { host, guest, roomId, state, players } = await roomWithOneMove();

    const accepted = nextEvent<GameState>(guest, 'undoAccepted');
    host.emit('undoRequested', { roomId });
    guest.emit('undoRequested', { roomId });
    const reverted = await accepted;

    expect(reverted.currentMove).toBe(0);
    expect(reverted.history).toHaveLength(1);
    expect(reverted.activeSubBoard).toBeNull();
    expect(reverted.currentPlayer).toBe(state.startingPlayer);
    expect(reverted.history[0].board.flat().every((c) => c === null)).toBe(true);

    // Play continues normally: the same player moves again, somewhere else
    const p = state.startingPlayer;
    const moved = nextEvent<GameState>(host, 'moveMade');
    players[p].emit('makeMove', { roomId, subBoardIdx: 0, squareIdx: 0, player: p });
    const next = await moved;
    expect(next.currentMove).toBe(1);
    expect(next.history[1].board[4][2]).toBeNull();
    expect(next.history[1].board[0][0]).toBe(p);
  });

  it('does nothing when there is no move to undo', async () => {
    const { host, guest, roomId } = await startRoom();

    const noUndo = noEvent(host, 'undoAccepted');
    host.emit('undoRequested', { roomId });
    guest.emit('undoRequested', { roomId });

    expect(await noUndo).toBe(true);
  });

  it('survives an undo request for a room that does not exist', async () => {
    const host = await newClient();
    host.emit('undoRequested', { roomId: 'ghost0' });

    // The server should still be up and answering
    const { roomId } = await host.emitWithAck('createGame');
    expect(roomId).toBeTruthy();
  });
});
