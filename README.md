# Ultimate Tic-Tac-Toe

**A real-time multiplayer take on tic-tac-toe's strategic big brother, built with React, TypeScript and Socket.IO.**

[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)](https://react.dev/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio&logoColor=white)](https://socket.io/)
[![Express](https://img.shields.io/badge/Express-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![Tested with Vitest](https://img.shields.io/badge/tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

🎥 **[Watch the video demo](https://www.youtube.com/watch?v=Ep1-CQzg570)**
**[Play it live](https://uttt-online-b27804f0df8d.herokuapp.com/)** 

<!-- TODO: add a screenshot or GIF of gameplay, e.g.  ![Gameplay](docs/gameplay.gif) -->

---

## What is Ultimate Tic-Tac-Toe?

Picture a tic-tac-toe board where every square holds a smaller tic-tac-toe board. You win a small board the usual way, with three in a row, and you win the **game** by winning three small boards in a row.

The twist: **where you play decides where your opponent must play next.** If you put your mark in the top-right square of a small board, your opponent has to make their next move in the top-right *board*. Every move is both an attack and a constraint, so players end up thinking several moves ahead.

<details>
<summary><b>Full rules</b></summary>

- Players take turns placing X or O. The starting player is chosen at random.
- The square you play in sends your opponent to the matching small board, and they must play there.
- If that board is already won or full, your opponent may play on **any** open board instead.
- Win three squares in a row on a small board to claim it. A full board with no winner is a draw and belongs to nobody.
- Claim three small boards in a row (horizontally, vertically or diagonally) to win the game.

</details>

## Features

- **Two ways to play:** pass-and-play on one device, or online against a friend using a 6-character room code.
- **Real-time multiplayer:** moves appear instantly for both players over WebSockets.
- **Cheat-proof online play:** the server checks every move against the rules before broadcasting it, so a modified client can't make illegal moves.
- **Undo by agreement:** in online games, either player can request an undo, and the last move is taken back only once both agree.
- **Move history:** a running list of every move with board coordinates.
- **Visual guidance:** the board(s) you're allowed to play in are highlighted, and claimed boards show their winner.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, CSS |
| Backend | Node.js, Express 5, Socket.IO 4 |
| Shared code | Framework-free TypeScript game engine, used by both client and server |
| Testing | Vitest, React Testing Library, real Socket.IO clients in integration tests |
| Deployment | Heroku (one Node process serves the app and the WebSocket server); Docker also supported |

## How it works

```mermaid
flowchart LR
    subgraph Browser["Browser (React)"]
        UI["UI components<br/>Board → SubBoard → Square"]
        Hook["useGameLogic hook"]
    end
    subgraph Shared["shared/ game engine"]
        Engine["initGame · validateMove<br/>applyMove · calculateWinner"]
    end
    subgraph Server["Node server"]
        IO["Socket.IO rooms<br/>(authoritative game state)"]
    end

    UI --> Hook --> Engine
    Hook <-- "makeMove / moveMade" --> IO
    IO --> Engine
```

### Key design decisions

**1. One game engine, shared by the client and the server.**
All the rules live in [`shared/gameLogic`](shared/gameLogic) as small, pure TypeScript functions with no React and no networking. The browser uses them to run local games and to give instant feedback. The server imports the *exact same code* to check online moves. Because the rules exist in only one place, the client and server can never disagree about what counts as a legal move.

**2. The server is the source of truth for online games.**
In online mode, the browser checks a move locally for fast feedback but doesn't apply it. It sends the move to the server, which validates it, updates the room's state and broadcasts the result to both players. Both screens therefore always show the same game, and tampering with the client gains nothing.

**3. Game state is immutable history.**
Each move adds a new snapshot to `history` instead of changing the board in place. This makes the move list, undo and React re-rendering simple and predictable. Things that can be calculated, such as whose turn it is or who won a board, are worked out from the board rather than stored separately, so they can't fall out of sync.

**4. Undo is a two-player handshake.**
The server keeps track of which players have asked for an undo. It uses a `Set` of connection IDs, so one player clicking twice doesn't count as both players agreeing. The last move is reverted only when both have asked.

## Testing

The project has **66 automated tests** across three layers:

| Suite | What it covers |
| --- | --- |
| [`tests/shared`](tests/shared) | Every game rule: turn order, active-board constraints, wins and draws on small and big boards, input bounds, immutability. Also a scripted full game, and a **property test that plays 100 random games** to check that the game always ends in a win or draw and never gets stuck. |
| [`tests/client`](tests/client) | The `useGameLogic` React hook, rendered with React Testing Library. |
| [`tests/server`](tests/server) | **Integration tests** that start a real server on a random port and connect two real Socket.IO clients to test rooms, move broadcasting, cheating attempts and the undo handshake. |

Writing the tests surfaced real bugs, which are now fixed and covered:
- The server accepted out-of-range moves, such as "square 42", from a modified client and broadcast them, corrupting the game state.
- The starting player was chosen once at startup instead of once per game.
- An undo request for a room that doesn't exist could crash the server.

```bash
npm test               # run the whole suite once
npm run test:watch     # re-run tests as you edit
npx vitest run tests/server            # run one folder
npx vitest run -t "undo"               # run tests whose name matches "undo"
```

## Running it locally

**Prerequisites:** Node.js 20+ and npm.

```bash
git clone https://github.com/Jon-Cactus/ultimate-tic-tac-toe.git
cd ultimate-tic-tac-toe
npm install
npm install --prefix server
```

**Development mode** (with hot reload) needs two terminals:

```bash
# Terminal 1: game server on http://localhost:3000
cd server && npm run dev

# Terminal 2: React app on http://localhost:5173
npm run dev
```

Open http://localhost:5173. Local play works with just the React app. To try online play by yourself, open two browser windows, host in one and join from the other with the room code.

**Production mode** (the way it runs when deployed) uses a single process:

```bash
npm run build:server && npm run build && npm start   # then open http://localhost:3000
```

No environment variables are needed locally. When deploying, the server reads `PORT` and `CLIENT_ORIGIN` (the allowed CORS origin); see [`server/.env.example`](server/.env.example).

## Project structure

```text
├── shared/              # The game engine: pure rule functions and shared TypeScript types
│   ├── gameLogic/       #   initGame, validateMove, applyMove, calculateWinner
│   └── interfaces.ts
├── src/                 # React client
│   ├── components/      #   LocalGame / OnlineLobby / OnlineGame containers, Game layout
│   │   └── ui/          #   Presentational pieces: Board, SubBoard, Square, StatusBar, HistoryList
│   ├── hooks/           #   useGameLogic: connects the engine to React state
│   └── context/         #   Game mode and player symbol context
├── server/src/
│   ├── app.ts           # Express + Socket.IO setup and event handlers
│   └── server.ts        # Entry point: reads env vars and starts listening
└── tests/               # Vitest suites (shared / client / server)
```

## Roadmap

- **Reconnect support:** rooms live in server memory, so a page refresh or server restart ends the game. Persisting rooms (for example in Redis) and letting players rejoin would fix this.
- **"Play again" after a win** without creating a new room.
- **Single-player mode** against a computer opponent.

---

Built by **Jonathan Spence**: [GitHub](https://github.com/Jon-Cactus)
