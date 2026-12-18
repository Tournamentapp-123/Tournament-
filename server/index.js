import 'dotenv/config';
import { createArenaServer } from './app.js';

const PORT = Number(process.env.PORT || 4100);
const { server, store } = createArenaServer();

async function boot() {
  try {
    await Promise.race([
      store.initPersistence(),
      new Promise((resolve) => setTimeout(resolve, 9000)),
    ]);
  } catch (err) {
    console.warn('[ESPORTS ARENA] Startup persistence fallback:', err.message);
  }
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[ESPORTS ARENA] Server listening on http://localhost:${PORT}`);
  });
}

boot();
