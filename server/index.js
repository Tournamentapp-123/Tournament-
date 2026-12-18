import 'dotenv/config';
import { createArenaServer } from './app.js';

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'production';
}

const PORT = Number(process.env.PORT || 4100);
console.log(`[ESPORTS ARENA] Initializing server (NODE_ENV=${process.env.NODE_ENV}, PORT=${PORT})...`);

const { server, store, close } = createArenaServer();

process.on('uncaughtException', (err) => {
  console.error('[ESPORTS ARENA] uncaughtException:', err?.stack || err);
});

process.on('unhandledRejection', (err) => {
  console.error('[ESPORTS ARENA] unhandledRejection:', err?.stack || err);
});

server.on('error', (err) => {
  console.error('[ESPORTS ARENA] HTTP server error:', err?.stack || err);
});

async function shutdown(signal) {
  console.log(`[ESPORTS ARENA] Received ${signal}, shutting down cleanly...`);
  try {
    await close();
  } catch {
    // ignore close error
  }
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

async function boot() {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[ESPORTS ARENA] Server listening on http://0.0.0.0:${PORT}`);
  });
  try {
    await Promise.race([
      store.initPersistence(),
      new Promise((resolve) => setTimeout(resolve, 9000)),
    ]);
  } catch (err) {
    console.warn('[ESPORTS ARENA] Startup persistence fallback:', err.message);
  }
}

boot();
