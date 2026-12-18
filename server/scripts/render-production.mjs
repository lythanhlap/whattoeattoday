import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { validateRenderEnv } from '../src/config/render.js';
import { createServer } from 'node:http';
import { isLegacyOrigin, redirectLegacyRequest } from '../src/config/legacyRedirect.js';

if (isLegacyOrigin(process.env.RENDER_EXTERNAL_URL)) {
  createServer(redirectLegacyRequest).listen(Number(process.env.PORT || 10000));
} else {
  await startProduction();
}

async function startProduction() {
  validateRenderEnv(process.env);
  process.env.SERVE_CLIENT = 'true';
  process.env.CORS_ORIGIN = process.env.RENDER_EXTERNAL_URL;
  process.env.PUBLIC_SITE_URL = process.env.RENDER_EXTERNAL_URL;

  const require = createRequire(import.meta.url);
  const cwd = fileURLToPath(new URL('../', import.meta.url));
  try {
    execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
      cwd,
      env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL_UNPOOLED },
      stdio: 'ignore',
    });
  } catch {
    throw new Error('Production migration failed. Check the direct database connection and migration status.');
  }

  await import('../src/server.js');
}
