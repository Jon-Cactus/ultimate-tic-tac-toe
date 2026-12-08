# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Ultimate Tic-Tac-Toe: a React 19 + TypeScript + Vite client with local (hot-seat) and online multiplayer modes, backed by an Express 5 + Socket.IO server. The repo has two npm packages: the client at the root and the server in `server/`, each with its own `package.json` and lockfile.

## Commands

Client (run from the repo root):
- `npm run dev`: Vite dev server on http://localhost:5173
- `npm run build`: type-check (`tsc -b`) and build into root `dist/`
- `npm run lint`: ESLint across the repo
- `npm test`: run the Vitest suite once (`npm run test:watch` for watch mode)
- `npx vitest run tests/shared/applyMove.test.ts` or `npx vitest run -t "undo"`: run one file, or tests matching a name
- `npm run typecheck:tests`: type-check the tests (Vitest strips types without checking them)
- `npm run preview`: serve the built client

Server (run from `server/`):
- `npm run dev`: run `src/server.ts` with `tsx watch` (port 3000 by default)
- `npm run build`: `tsc` into `server/dist/`
- `npm start`: `node dist/server/src/server.js`

From the root, `npm run build:server` and `npm start` delegate to the server package. `heroku-postbuild` installs and builds the server, then builds the client.

### Tests
- Every test lives in `tests/` (`shared/`, `client/`, `server/`), configured in `vitest.config.mts`. They sit outside the app and server tsconfigs so builds don't compile them; `tests/tsconfig.json` handles type-checking.
- Tests run in Node by default. React tests opt into jsdom with a `// @vitest-environment jsdom` comment on the first line.
- `tests/helpers.ts` has deterministic state builders (`newGame`, `stateFromBoard`, `playMoves`, `fill`) and a seeded PRNG. Tests mock `Math.random` whenever the starting player matters.
- Server tests call `createGameServer()` from `server/src/app.ts`, listen on port 0, and connect real `socket.io-client` sockets.

### Environment
- Client: `VITE_BACKEND_URL` (see `src/.env.example`) is the Socket.IO server URL used in `OnlineLobby.tsx`.
- Server: `PORT` (default 3000) and `CLIENT_ORIGIN` (CORS origin, default `http://localhost:5173`); see `server/.env.example`.

## Architecture

### Shared game engine (`shared/`)
The client and server both import the pure, functional game logic in `shared/gameLogic/` and the types in `shared/interfaces.ts`. Any rule change must happen here so both sides stay in agreement.
- `GameState` = `{ history: HistoryEntry[], currentMove, activeSubBoard, startingPlayer, currentPlayer }`. Each `HistoryEntry` is `{ board, activeSubBoard }`, which is what lets undo restore the active board. `Board` is 9 sub-boards of 9 cells (`'X' | 'O' | null`). The current board is `history[currentMove].board`.
- `validateMove` works out whose turn it is from `currentMove % 2` and `startingPlayer` (picked at random on every `initGame` call). It ignores `currentPlayer`, which `applyMove` and the server's undo keep updated for the UI.
- `validateMove` returns a boolean. It also bounds-checks indices, because the server passes client input straight to it. `applyMove` returns a new immutable `GameState` and sets `activeSubBoard` to the played square's index, or `null` (play anywhere) if that sub-board is already won.
- `calculateWinner(board)` in `helpers.ts` computes the sub-board winners and the overall winner on demand, either `'X' | 'O' | 'draw' | null`. Winners are never stored in state. A drawn sub-board counts as decided but never toward a game win.
- Imports inside `shared/` use `.js` extensions because the server compiles with `NodeNext` module resolution. Keep them when adding files.

### Client (`src/`)
- `App.tsx` chooses between `LocalGame` and `OnlineLobby`. It provides `ModeContext` and `PlayerContext` from `src/context/Context.ts`.
- `src/hooks/useGameLogic.ts` wraps the shared engine in React state. It exposes `handleMove` (applies the move locally, used by LocalGame), `isValidMove`, and `syncState` (replaces state with what the server sends, used by OnlineGame).
- `LocalGame` and `OnlineGame` are containers that feed props into the presentational `Game`, which renders `components/ui/*` (Board → SubBoard → Square, plus StatusBar and HistoryList).
- In online mode the client only pre-validates a move before emitting `makeMove`. The server is authoritative: state changes only when the client receives `moveMade` or `startGame`.

### Server (`server/src/`)
- `app.ts` exports `createGameServer(clientOrigin)`, which builds the Express app, HTTP server and Socket.IO instance without listening. Each call has its own in-memory `rooms: Record<roomId, GameState>`, lost on restart. `server.ts` is only the entry point: it reads env vars and calls `listen`.
- Socket events: `createGame`, `joinGame`, `getState`, `makeMove` (validated with `validateMove`, applied with `applyMove`, broadcast as `moveMade`), and `undoRequested` (each player's socket id goes into a Set; once 2 distinct sockets have asked, the server pops the last history entry in place and emits `undoAccepted`). Local games have a "new game" reset instead of undo.
- The server also serves the built client from the root `dist/` (it resolves `../../../../dist` from `server/dist/server/src/`) and has an SPA catch-all route. In production, one process serves the client and the WebSocket server.
- `server/tsconfig.json` includes `../shared`, which is why the compiled entry point is `dist/server/src/server.js`.

### Deployment
- The repo is set up for Heroku: root `start` and `heroku-postbuild` scripts, Node 24.x.
- `docker-compose.yml` and `server/Dockerfile` build the backend alone, using a Vercel-hosted client as `CLIENT_ORIGIN`.

## Notes
- `README.md` is written for portfolio readers, such as recruiters, rather than as developer docs. Update its test count and feature list when either changes.
- `.gitattributes` enforces LF line endings. Mixing CRLF commits (Windows git with `autocrlf` plus WSL git) caused full-file merge conflicts in the past.
