import { spawn } from 'node:child_process';

const serverProc = spawn('node', ['server/index.js'], {
  stdio: 'inherit',
  env: { ...process.env },
});

const clientProc = spawn('pnpm', ['--dir', 'client', 'dev'], {
  stdio: 'inherit',
  env: { ...process.env },
});

function shutdown() {
  serverProc.kill('SIGTERM');
  clientProc.kill('SIGTERM');
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
