import { handleTurnError } from '../src/controllers/cookingAssistantController.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { createBudget, recordTurn } from '../src/services/cookingOperations.js';

test('session and global quota reject before spending, reset at midnight UTC', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const charge = createBudget({ perSession: 2, perDay: 3 });
  const limited = error => error.code === 'RATE_LIMITED' && error.statusCode === 429
    && error.details.retryAfterSeconds === 1;
  charge('a', 1);
  charge('a', 2);
  assert.throws(() => charge('A', 86399999), limited);
  charge('b', 86399999);
  assert.throws(() => charge('c', 86399999), limited);
  assert.equal(warn.mock.callCount(), 1);
  charge('a', 86400000);
});

test('TC36 metrics accept only whitelisted fields and can be disabled independently', async t => {
  const info = t.mock.method(console, 'info', () => {});
  env.cookingAssistant = true;
  env.cookingMetrics = true;
  const app = createApp();
  const path = '/api/v1/cooking-assistant/events';
  const event = { event: 'voice_fallback', result: 'unclear' };
  await request(app).post(path).send({ ...event, text: 'private-marker' }).expect(400);
  await request(app).post(path).send({ ...event, result: 'private-marker' }).expect(400);
  await request(app).post(path).send(event).expect(204);
  recordTurn('private-marker', 'private-marker', 10);
  assert.equal(info.mock.callCount(), 2);
  assert.doesNotMatch(JSON.stringify(info.mock.calls.map(call => call.arguments)), /private-marker/);
  env.cookingMetrics = false;
  await request(app).post(path).send(event).expect(204);
  assert.equal(info.mock.callCount(), 2);
  env.cookingAssistant = false;
  await request(createApp()).post('/api/v1/cooking-assistant/turns').send({}).expect(404);
});

test('TC36 upstream failures never reach global logging or public messages', () => {
  let status;
  let payload;
  const response = {
    status(code) { status = code; return this; },
    json(body) { payload = body; },
  };
  handleTurnError(new Error('private-marker'), response, () => assert.fail('raw error escaped'));
  assert.equal(status, 500);
  assert.equal(payload.error.code, 'INTERNAL_SERVER_ERROR');
  assert.doesNotMatch(JSON.stringify(payload), /private-marker/);
});

test('TC36 even a recognized error code cannot forward untrusted details', () => {
  for (const code of ['INVALID_TURN', 'RECIPE_CHANGED', 'RECIPE_NOT_FOUND', 'RATE_LIMITED']) {
    const failure = Object.assign(new Error('private-marker'), {
      code, details: { retryAfterSeconds: 'private-marker', extra: 'private-marker' },
    });
    let forwarded;
    handleTurnError(failure, null, error => { forwarded = error; });
    assert.equal(forwarded.code, code);
    assert.doesNotMatch(forwarded.message + JSON.stringify(forwarded.details), /private-marker/);
  }
});

test('T08 only bounded latency, fixed reasons and coarse categories enter metrics', async t => {
  const info = t.mock.method(console, 'info', () => {});
  const before = { cookingAssistant: env.cookingAssistant, cookingMetrics: env.cookingMetrics };
  t.after(() => Object.assign(env, before));
  env.cookingAssistant = true;
  env.cookingMetrics = true;
  const app = createApp();
  const post = body => request(app).post('/api/v1/cooking-assistant/events').send(body);
  const latency = { event: 'turn_latency', result: 'speech', durationMs: 420, channel: 'voice', network: 'wifi' };
  const action = { event: 'action_result', result: 'rejected', action: 'NEXT_STEP', reason: 'stale' };
  await post(action).expect(204);
  await post(latency).expect(204);
  await post({ ...latency, durationMs: null }).expect(204);
  for (const patch of [{ durationMs: -1 }, { durationMs: 120001 }, { durationMs: 1.5 }, { network: 'private-marker' },
    { channel: 'text' }, { result: 'display', durationMs: null }, { utterance: 'private-marker' }]) {
    await post({ ...latency, ...patch }).expect(400);
  }
  for (const patch of [{ result: 'applied' }, { action: 'private-marker' }, { reason: 'private-marker' }]) {
    await post({ ...action, ...patch }).expect(400);
  }
  recordTurn('text', 'recipe', 12, { utterance: 'Bao nhiêu private-marker?' });
  const logs = info.mock.calls.map(call => JSON.parse(call.arguments[0]));
  assert.equal(logs.length, 4);
  assert.equal(logs.at(-1).category, 'quantity');
  assert.doesNotMatch(JSON.stringify(logs), /private-marker/);
});
