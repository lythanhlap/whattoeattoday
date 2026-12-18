// Applies Prisma migrations and starts the Express API in a single PID-1 Node process.
// Used on platforms without a separate pre-deploy hook (such as Render Free Tier).
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const prismaCli = require.resolve('prisma/build/index.js');
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
  cwd: serverDir,
  stdio: 'inherit',
  env: process.env,
});

await import('../src/server.js');
