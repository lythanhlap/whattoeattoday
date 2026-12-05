// BUSINESS_REQUIREMENTS §15: comments (and reports, cooksnaps) are rate limited against spam.
// The test suite raises limits for NODE_ENV=test, so this exercises the middleware with
// production limits directly, using the in-process limiter (REDIS_URL is empty in test.env).
import assert from 'node:assert/strict';
import test from 'node:test';
import { env } from '../src/config/env.js';
import { rateLimit } from '../src/middlewares/rateLimit.js';

function run(middleware, request) {
  return new Promise((resolve) => { middleware(request, {}, (error) => resolve(error || null)); });
}

test('rate limit blocks requests above the limit with RATE_LIMITED', async () => {
  const previous = env.nodeEnv;
  env.nodeEnv = 'development';
  try {
    const limiter = rateLimit({ max: 30, windowMs: 60_000 });
    const request = { ip: `198.51.100.${Date.now() % 250}`, baseUrl: '/api/v1', path: '/recipes/rate-limit-test/comments' };
    for (let index = 0; index < 30; index += 1) assert.equal(await run(limiter, request), null, `request ${index + 1} is allowed`);
    const blocked = await run(limiter, request);
    assert.equal(blocked?.statusCode, 429);
    assert.equal(blocked?.code, 'RATE_LIMITED');
    assert.ok(blocked.details.retryAfterSeconds >= 1);

    const otherClient = await run(limiter, { ...request, ip: '203.0.113.7' });
    assert.equal(otherClient, null, 'limits are tracked per client');
  } finally {
    env.nodeEnv = previous;
  }
});
