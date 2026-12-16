# Ultimate Tic-Tac-Toe

A real-time multiplayer strategy game built with React, TypeScript and Socket.IO.

**[Play it live](http://uttt.online)** · **[Watch the video demo](https://www.youtube.com/watch?v=Ep1-CQzg570)**

![An online game in two browser windows, with each move appearing on both boards](docs/gameplay.gif)

## The game

Each square of a tic-tac-toe board holds a smaller tic-tac-toe board. Win three small boards in a row to win the game.

The twist is that **your move decides where your opponent plays next**. If you play in the top-right square of a small board, your opponent must play in the top-right board. If that board is already won or full, they can play on any open board.

## Features

- **Local and online play:** share one device, or send a friend a 6-character room code.
- **Live updates:** moves reach both players over WebSockets.
- **Undo by agreement:** in online games, a move is taken back only when both players ask for it.
- **Move guidance and history:** playable boards are highlighted, and every move is listed.
- **Fits any screen:** the board resizes so all of it stays in view, from phones to desktops.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite
- **Backend:** Node.js, Express 5, Socket.IO
- **Testing:** Vitest, React Testing Library
- **Hosting:** Heroku, with one Node process serving both the app and the WebSocket server

## How it's built

- **One rules engine for client and server.** The rules are pure TypeScript functions in [`shared/gameLogic`](shared/gameLogic). The browser uses them for local games and instant feedback, and the server uses the same code to check online moves, so the two can't disagree about what is legal.
- **The server owns online games.** The browser sends a move and waits. The [server](server/src/app.ts) checks it against the rules and turn order, updates the game, and sends the result to both players.
- **Every move is a snapshot.** Each move adds a new board to the game's history instead of changing the old one, which keeps undo and the move list simple. Winners are calculated from the board, so they can't fall out of sync with it.

## Testing

The 66 automated tests cover the game rules, the React game hook and the server. They include:

- a test that plays 100 random games and checks that each one ends in a win or a draw
- integration tests that connect real Socket.IO clients to a running server

Writing them exposed three bugs, all now fixed: the server accepted moves outside the board, an undo request for a missing room could crash it, and the starting player was picked once per server start instead of once per game.

## Run it locally

You'll need Node.js 24.

```bash
git clone https://github.com/Jon-Cactus/ultimate-tic-tac-toe.git
cd ultimate-tic-tac-toe
npm install
npm install --prefix server

npm run dev --prefix server   # terminal 1: game server
npm run dev                   # terminal 2: app at http://localhost:5173
```

To try online play on your own, host a game in one browser window and join it from another. Run the tests with `npm test`.

## What's next

- Let players rejoin after a refresh. Games currently live in server memory, so they also end when the server restarts.
- Add a "play again" button for online games.
- Add a computer opponent.

---

Built by [Jonathan Spence](https://github.com/Jon-Cactus)
