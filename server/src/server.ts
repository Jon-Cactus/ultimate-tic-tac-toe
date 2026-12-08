import 'dotenv/config';
import { createGameServer } from './app.js';

// Environment setup
const PORT = Number(process.env.PORT) || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173'; // Vite's default port

const { server } = createGameServer(CLIENT_ORIGIN);

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT}`);
});
