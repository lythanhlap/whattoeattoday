import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/lib/prisma.js';
import { createAccessToken } from '../src/utils/auth.js';

const path = '/api/v1/cooking-assistant/turns';
const meta = { sessionId: randomUUID(), turnId: randomUUID(), revision: 0 };
const slug = 'cook-' + randomUUID();
const body = {
  ...meta, recipeSlug: slug, recipeUpdatedAt: new Date().toISOString(), stepNumber: 1,
  timer: null, servings: 2, omittedIngredientIds: [], recentTurns: [],
  utterance: ' Hẹn 5 phút ', locale: 'vi', channel: 'text',
};
env.cookingAssistant = true;
env.cookingVoice = false;
const app = createApp();
const send = patch => request(app).post(path).send({ ...body, ...patch });

test('invalid JSON and invalid turns fail before recipe lookup', async () => {
  await request(app).post(path).type('json').send('{').expect(400);
  for (const patch of [
    { utterance: ' ' }, { utterance: 'x'.repeat(501) }, { revision: -1 }, { stepNumber: '1' },
    { sessionId: null }, { extra: true }, { openAI: 'yes' }, { timer: {} }, { recentTurns: [{ user: 'a' }] },
    { servings: 0 }, { channel: 'voice' }, { recipeUpdatedAt: '2026-02-31T00:00:00Z' },
    { omittedIngredientIds: [meta.turnId, meta.turnId] },
  ]) {
    const result = await send(patch).expect(400);
    assert.deepEqual(result.body, { data: null, meta: {}, error: { code: 'INVALID_TURN', message: 'Invalid cooking turn' } });
  }
});

test('only a current public recipe with matching context yields a command', async t => {
  const user = await prisma.user.create({ data: {
    username: slug.slice(0, 25), email: slug + '@example.test', status: 'ACTIVE', passwordHash: randomUUID(),
  } });
  t.after(async () => {
    await prisma.recipe.deleteMany({ where: { slug } });
    await prisma.user.delete({ where: { id: user.id } });
    await prisma.$disconnect();
  });
  const recipe = await prisma.recipe.create({ data: {
    title: 'Timer test', slug, authorId: user.id, status: 'PUBLISHED', visibility: 'PUBLIC',
    steps: { create: { stepNumber: 1, instruction: 'Wait' } },
  } });
  body.recipeUpdatedAt = recipe.updatedAt.toISOString();
  const response = await send({}).expect(200);
  assert.equal((await request(app).get('/api/v1/cooking-assistant/capabilities')).body.data.voice, false);
  env.cookingVoice = true;
  try {
    const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected provider call'); });
    const realtimePath = '/api/v1/cooking-assistant/realtime';
    const token = createAccessToken(user);
    const call = (patch = {}) => request(app).post(realtimePath)
      .auth(token, { type: 'bearer' }).send({ consent: true, sdp: 'v=0\r\nm=audio 9 RTP/AVP 0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n',
        turn: { ...body, channel: 'voice', utterance: 'connect' }, ...patch });
    await call().expect(404);
    const config = { cookingOpenAI: env.cookingOpenAI, cookingRealtime: env.cookingRealtime,
      openAIKey: env.openAIKey, openAIDailyLimit: env.openAIDailyLimit, appEnv: env.appEnv, nodeEnv: env.nodeEnv };
    Object.assign(env, { cookingOpenAI: true, cookingRealtime: true, openAIKey: 'test-only', openAIDailyLimit: 1, appEnv: 'test' });
    try {
      await request(app).post(realtimePath).set('Origin', env.corsOrigin).send({}).expect(401);
      await call({ consent: false }).expect(400);
      await call({ sdp: 'invalid' }).expect(400);
      await call({ turn: { ...body, channel: 'voice', utterance: 'connect', recipeSlug: randomUUID() } }).expect(404);
      await call({ turn: { ...body, channel: 'voice', utterance: 'connect', recipeUpdatedAt: new Date(0).toISOString() } }).expect(409);
      env.nodeEnv = 'production';
      const capabilities = await request(app).get('/api/v1/cooking-assistant/capabilities').expect(200);
      assert.equal(capabilities.body.data.realtime, undefined);
      await call().expect(404);
      assert.equal(fetch.mock.callCount(), 0);
    } finally { Object.assign(env, config); }
    assert.deepEqual((await send({ channel: 'voice' }).expect(200)).body, response.body);
  } finally { env.cookingVoice = false; }
  assert.deepEqual(response.body, { data: { source: 'command', reply: null,
    action: { type: 'START_TIMER', minutes: 5 } }, meta, error: null });
  assert.deepEqual((await send({}).expect(200)).body, response.body);
  assert.equal((await send({ utterance: 'Đừng hẹn 5 phút' }).expect(200)).body.data.action, null);
  await send({ stepNumber: 2 }).expect(400);
  await send({ omittedIngredientIds: [randomUUID()] }).expect(400);
  await send({ recipeUpdatedAt: new Date(0).toISOString() }).expect(409);
  env.cookingCommands = false;
  try {
    assert.equal((await send({}).expect(200)).body.data.action, null);
    assert.equal((await send({ utterance: 'Nhắc lại' }).expect(200)).body.data.source, 'recipe');
  } finally { env.cookingCommands = true; }
  const missing = await send({ recipeSlug: randomUUID() }).expect(404);
  await prisma.user.update({ where: { id: user.id }, data: { status: 'SUSPENDED' } });
  assert.deepEqual((await send({}).expect(404)).body, missing.body);
  await prisma.user.update({ where: { id: user.id }, data: { status: 'ACTIVE' } });
  for (const data of [{ visibility: 'UNLISTED' }, { visibility: 'PRIVATE' },
    { visibility: 'PUBLIC', status: 'DRAFT' }, { status: 'PUBLISHED', hiddenAt: new Date() },
    { hiddenAt: null, deletedAt: new Date() }]) {
    await prisma.recipe.update({ where: { slug }, data });
    assert.deepEqual((await send({}).expect(404)).body, missing.body);
  }
});
