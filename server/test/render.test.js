import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { validateRenderEnv } from '../src/config/render.js';

test('Render requires separate JWT keys and matching TLS database endpoints', () => {
  const config = {
    NODE_ENV: 'production',
    RENDER_EXTERNAL_URL: 'https://example.onrender.com',
    JWT_ACCESS_SECRET: 'a'.repeat(40),
    JWT_REFRESH_SECRET: 'b'.repeat(40),
    DATABASE_URL: 'postgresql://example-pooler.neon.tech/db?sslmode=require',
    DATABASE_URL_UNPOOLED: 'postgresql://example.neon.tech/db?sslmode=require',
  };
  validateRenderEnv(config);
  for (const override of [
    { JWT_ACCESS_SECRET: config.JWT_REFRESH_SECRET },
    { JWT_ACCESS_SECRET: '' },
    { DATABASE_URL_UNPOOLED: config.DATABASE_URL },
    { DATABASE_URL: config.DATABASE_URL.replace('require', 'disable') },
    { DATABASE_URL: config.DATABASE_URL.replace('/db', '/other') },
    { RENDER_EXTERNAL_URL: 'http://localhost' },
  ]) assert.throws(() => validateRenderEnv({ ...config, ...override }));
});

test('Render serves browser routes while preserving API and asset errors', async (t) => {
  const publicDir = await mkdtemp(join(tmpdir(), 'bepnha-'));
  t.after(() => rm(publicDir, { recursive: true, force: true }));
  await writeFile(join(publicDir, 'index.html'), '<main>Landing</main>');
  const app = createApp({ publicDir });
  for (const path of ['/', '/trang-chu']) {
    await request(app).get(path).accept('html').expect(200, '<main>Landing</main>');
  }
  await request(app).get('/api/v1/health').expect(200).expect('Content-Type', /json/);
  await request(app).get('/api/v1/missing').accept('html').expect(404).expect('Content-Type', /json/);
  await request(app).get('/assets/missing.js').expect(404);
});
