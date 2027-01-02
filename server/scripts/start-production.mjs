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

// Strictly restricted to explicit staging opt-in; production must never run seed data.
if (process.env.APP_ENV === 'staging' && process.env.SEED_ON_BOOT === 'true') {
  console.log('Running staging seed (APP_ENV=staging, SEED_ON_BOOT=true)...');
  execFileSync(process.execPath, [path.join(serverDir, 'prisma', 'seed.js')], {
    cwd: serverDir,
    stdio: 'inherit',
    env: process.env,
  });
}

await import('../src/server.js');
