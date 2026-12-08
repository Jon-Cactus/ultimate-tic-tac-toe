# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Ultimate Tic-Tac-Toe: a React 19 + TypeScript + Vite client with local (hot-seat) and online multiplayer modes, backed by an Express 5 + Socket.IO server. The repo has two npm packages: the client at the root and the server in `server/`, each with its own `package.json` and lockfile.

## Commands

Client (run from the repo root):
- `npm run dev`: Vite dev server on http://localhost:5173
- `npm run build`: type-check (`tsc -b`) and build into root `dist/`
- `npm run lint`: ESLint across the repo
- `npm run preview`: serve the built client

Server (run from `server/`):
- `npm run dev`: run `src/server.ts` with `tsx watch` (port 3000 by default)
- `npm run build`: `tsc` into `server/dist/`
- `npm start`: `node dist/server/src/server.js`

From the root, `npm run build:server` and `npm start` delegate to the server package. `heroku-postbuild` installs and builds the server, then builds the client.

There is no test suite. The server's `test` script calls itself recursively, so don't run it.

### Environment
- Client: `VITE_BACKEND_URL` (see `src/.env.example`) is the Socket.IO server URL used in `OnlineLobby.tsx`.
- Server: `PORT` (default 3000) and `CLIENT_ORIGIN` (CORS origin, default `http://localhost:5173`); see `server/.env.example`.

## Architecture

### Shared game engine (`shared/`)
The client and server both import the pure, functional game logic in `shared/gameLogic/` and the types in `shared/interfaces.ts`. Any rule change must happen here so both sides stay in agreement.
- `GameState` = `{ history: Board[], currentMove, activeSubBoard, startingPlayer }`. `Board` is 9 sub-boards of 9 cells (`'X' | 'O' | null`). The current board is `history[currentMove]`.
- Whose turn it is is never stored. It is derived from `currentMove % 2` and `startingPlayer`, which `initGame` picks at random.
- `validateMove` returns a boolean. `applyMove` returns a new immutable `GameState` and sets `activeSubBoard` to the played square's index, or `null` (play anywhere) if that sub-board is already won.
- `calculateWinner(board)` in `helpers.ts` computes the sub-board winners and the overall winner on demand. Winners are never stored in state.
- Imports inside `shared/` use `.js` extensions because the server compiles with `NodeNext` module resolution. Keep them when adding files.

### Client (`src/`)
- `App.tsx` chooses between `LocalGame` and `OnlineLobby`. It provides `ModeContext` and `PlayerContext` from `src/context/Context.ts`.
- `src/hooks/useGameLogic.ts` wraps the shared engine in React state. It exposes `handleMove` (applies the move locally, used by LocalGame), `isValidMove`, and `syncState` (replaces state with what the server sends, used by OnlineGame).
- `LocalGame` and `OnlineGame` are containers that feed props into the presentational `Game`, which renders `components/ui/*` (Board → SubBoard → Square, plus StatusBar and HistoryList).
- In online mode the client only pre-validates a move before emitting `makeMove`. The server is authoritative: state changes only when the client receives `moveMade` or `startGame`.

### Server (`server/src/server.ts`)
- A single file holds room state in memory (`rooms: Record<roomId, GameState>`), which is lost on restart.
- Socket events: `createGame`, `joinGame`, `getState`, `makeMove` (validated with `validateMove`, applied with `applyMove`, broadcast as `moveMade`), and `resetRequested` (each player's socket id goes into a Set; once 2 distinct sockets have asked, the server re-inits the game and emits `startGame`).
- The server also serves the built client from the root `dist/` (it resolves `../../../../dist` from `server/dist/server/src/`) and has an SPA catch-all route. In production, one process serves the client and the WebSocket server.
- `server/tsconfig.json` includes `../shared`, which is why the compiled entry point is `dist/server/src/server.js`.

### Deployment
- The repo is set up for Heroku: root `start` and `heroku-postbuild` scripts, Node 24.x.
- `docker-compose.yml` and `server/Dockerfile` build the backend alone, using a Vercel-hosted client as `CLIENT_ORIGIN`.

## Notes
- `README.md` describes the layout as `client/` and `shared/hooks/`. That is out of date: the client lives in `src/` and the hook is at `src/hooks/useGameLogic.ts`.
