import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './lib/prisma.js';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}, shutting down gracefully...`);
  const forceExitTimer = setTimeout(() => process.exit(1), 10_000);
  forceExitTimer.unref?.();
  server.close(async () => {
    await prisma.$disconnect().catch(() => {});
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' || error.code === 'EACCES') {
    console.error(
      `Cannot listen on port ${env.port} (${error.code}). Another process is using it, or the OS reserves it `
      + '(on Windows check `netsh int ipv4 show excludedportrange protocol=tcp`). '
      + 'Set PORT in server/.env and VITE_API_BASE_URL in client/.env to a free port.',
    );
    process.exit(1);
  }
  throw error;
});
