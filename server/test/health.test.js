import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { assertProductionEnv, parseTrustProxy } from '../src/config/env.js';
import { prisma } from '../src/lib/prisma.js';

const app = createApp();

after(async () => {
  await prisma.$disconnect();
});

test('health endpoint reports the service is running with the shared response shape', async () => {
  const response = await request(app).get('/api/v1/health');

  assert.equal(response.status, 200);
  assert.equal(response.body.data.status, 'ok');
  assert.deepEqual(response.body.meta, {});
  assert.equal(response.body.error, null);
});

test('readiness endpoint verifies database connectivity without leaking secrets', async () => {
  const response = await request(app).get('/api/v1/health/ready');

  assert.equal(response.status, 200);
  assert.equal(response.body.data.status, 'ready');
  assert.equal(response.body.data.checks.database, 'ok');
  assert.equal(response.body.error, null);
  assert.equal(JSON.stringify(response.body).includes('postgresql://'), false);
});

test('assertProductionEnv rejects missing, wildcard, default, weak, or identical secrets', () => {
  const validEnv = {
    DATABASE_URL: 'postgresql://app:strong-pass@postgres:5432/recipe_community',
    CORS_ORIGIN: 'https://bepnha.vn',
    JWT_ACCESS_SECRET: 'a'.repeat(40),
    JWT_REFRESH_SECRET: 'b'.repeat(40),
  };

  assert.doesNotThrow(() => assertProductionEnv(validEnv));
  assert.throws(() => assertProductionEnv({ ...validEnv, DATABASE_URL: '' }), /Missing required production environment variables: DATABASE_URL/);
  assert.throws(() => assertProductionEnv({ ...validEnv, CORS_ORIGIN: '*' }), /CORS_ORIGIN cannot be wildcard/);
  assert.throws(() => assertProductionEnv({ ...validEnv, JWT_ACCESS_SECRET: 'development-access-secret' }), /strong/);
  assert.throws(() => assertProductionEnv({ ...validEnv, JWT_ACCESS_SECRET: 'short-secret' }), /strong/);
  assert.throws(() => assertProductionEnv({ ...validEnv, JWT_REFRESH_SECRET: validEnv.JWT_ACCESS_SECRET }), /distinct/);

  assert.equal(parseTrustProxy(undefined), false);
  assert.equal(parseTrustProxy('false'), false);
  assert.equal(parseTrustProxy('true'), true);
  assert.equal(parseTrustProxy('1'), 1);
});

test('unknown API routes return the not-found error contract', async () => {
  const response = await request(app).get('/api/v1/khong-ton-tai');

  assert.equal(response.status, 404);
  assert.equal(response.body.data, null);
  assert.equal(response.body.error.code, 'ROUTE_NOT_FOUND');
});
