import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { createClient } from 'redis';
import { env } from '../src/config/env.js';
import { getRedisStatus, rateLimit } from '../src/middlewares/rateLimit.js';

const enabled = process.env.RUN_REDIS_INTEGRATION === '1' && Boolean(process.env.REDIS_URL);

test('Redis health reports connection, memory and eviction policy', { skip: enabled ? false : 'Set RUN_REDIS_INTEGRATION=1 and REDIS_URL to run this integration test.' }, async () => {
  // The Redis client is unref'ed so the API process can exit cleanly. Keep the
  // test event loop alive while the first connection is being established.
  const keepAlive = setInterval(() => {}, 1000);
  let status;
  try {
    status = await getRedisStatus();
  } finally {
    clearInterval(keepAlive);
  }
  assert.equal(status.configured, true);
  assert.equal(status.connected, true);
  assert.equal(status.mode, 'redis');
  assert.ok(status.usedMemory);
  assert.ok(status.redisVersion);
  if (status.evictionPolicy) assert.match(status.evictionPolicy, /lru|noeviction|allkeys/);
});

test('Redis shares a route budget across parallel requests and expires it', { skip: !enabled }, async () => {
  const keepAlive = setInterval(() => {}, 1000);
  const previous = env.nodeEnv;
  const redis = createClient({ url: env.redisUrl, socket: { connectTimeout: 500, reconnectStrategy: false } });
  env.nodeEnv = 'development';
  try {
    await redis.connect();
    const scope = `redis-budget-test-${randomUUID()}`;
    const firstWorker = rateLimit({ scope, max: 1, windowMs: 2_000 });
    const secondWorker = rateLimit({ scope, max: 1, windowMs: 2_000 });
    const request = { ip: '203.0.113.9' };
    const run = (limiter) => new Promise((resolve) => limiter(request, {}, resolve));
    const results = await Promise.all([run(firstWorker), run(secondWorker)]);
    assert.equal(results.filter((result) => result === undefined).length, 1);
    const blocked = results.find(Boolean);
    assert.equal(blocked?.code, 'RATE_LIMITED');
    assert.ok(blocked.details.retryAfterSeconds <= 2);
    const ttl = await redis.pTTL(`rate:v2:${scope}:${request.ip}`);
    assert.ok(ttl > 0 && ttl <= 2_000);

    await delay(ttl + 50);
    assert.equal(await run(secondWorker), undefined);
  } finally {
    if (redis.isOpen) redis.destroy();
    env.nodeEnv = previous;
    clearInterval(keepAlive);
  }
});
