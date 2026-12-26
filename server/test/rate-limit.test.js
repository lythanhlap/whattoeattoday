// BUSINESS_REQUIREMENTS §15: comments (and reports, cooksnaps) are rate limited against spam.
// The test suite raises limits for NODE_ENV=test, so this exercises the middleware with
// production limits directly using the in-process limiter. Redis has its own integration suite.
import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { env } from '../src/config/env.js';
import { rateLimit } from '../src/middlewares/rateLimit.js';

const originalRedisUrl = env.redisUrl;
before(() => { env.redisUrl = ''; });
after(() => { env.redisUrl = originalRedisUrl; });

function run(middleware, request) {
  return new Promise((resolve) => { middleware(request, {}, (error) => resolve(error || null)); });
}

test('rate limit blocks requests above the limit with RATE_LIMITED', async () => {
  const previous = env.nodeEnv;
  env.nodeEnv = 'development';
  try {
    const limiter = rateLimit({ scope: 'comment-limit-test', max: 30, windowMs: 60_000 });
    const request = { ip: '198.51.100.10', baseUrl: '/api/v1', path: '/recipes/example/comments' };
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

test('rate limit uses one budget per scope and client and resets at the end of the window', async (context) => {
  const previous = env.nodeEnv;
  env.nodeEnv = 'development';
  context.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  try {
    const commentLimit = rateLimit({ scope: 'comment-budget-test', max: 1, windowMs: 5_000 });
    const reportLimit = rateLimit({ scope: 'report-budget-test', max: 1 });
    const request = { ip: '203.0.113.8', baseUrl: '/api/v1', path: '/recipes/example/comments' };
    assert.equal(await run(commentLimit, request), null);
    assert.equal(await run(reportLimit, { ...request, path: '/recipes/example/report' }), null);

    context.mock.timers.tick(4_000);
    const secondComment = { ...request, path: '/recipes/another/comments' };
    const blocked = await run(commentLimit, secondComment);
    assert.equal(blocked?.code, 'RATE_LIMITED');
    assert.equal(blocked.details.retryAfterSeconds, 1);

    context.mock.timers.tick(1_000);
    assert.equal(await run(commentLimit, secondComment), null);
  } finally {
    env.nodeEnv = previous;
  }
});
