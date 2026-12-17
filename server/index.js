import 'dotenv/config';
import { createArenaServer } from './app.js';

const PORT = Number(process.env.PORT || 4100);
const { server, store } = createArenaServer();

async function boot() {
  await store.initPersistence();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[ESPORTS ARENA] Server listening on http://localhost:${PORT}`);
  });
}

boot();
