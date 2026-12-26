import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { prisma } from '../src/lib/prisma.js';
import { MAX_PANTRY_IMAGE_BYTES } from '../src/validators/pantryImageValidator.js';

// An 8 by 8 grayscale JPEG with a JFIF metadata segment.
const jpeg = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAAIAAgBAREA/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oACAEBAAA/ACv/2Q==',
  'base64',
);
const app = createApp();
const base = '/api/v1/recipes/pantry';
const config = {
  redisUrl: env.redisUrl,
  appEnv: env.appEnv,
  pantryImageUnlimited: env.pantryImageUnlimited,
  pantryImageAnalysis: env.pantryImageAnalysis,
  pantryImageDailyLimit: env.pantryImageDailyLimit,
  openAIKey: env.openAIKey,
};

function analyze(body = jpeg, mime = 'image/jpeg') {
  return request(app).post(`${base}/analyze-image`).set('Content-Type', mime).send(body);
}

function completed(items, { cucumberEvidence = 'none', waxGourdEvidence = 'none' } = {}) {
  return Response.json({
    status: 'completed',
    output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: JSON.stringify({ items, cucumberEvidence, waxGourdEvidence }) }] }],
  });
}

async function usage() {
  const rows = await prisma.$queryRaw`SELECT "calls" FROM "pantry_image_usage" WHERE "day" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`;
  return rows[0]?.calls ?? 0;
}

async function clearUsage() {
  await prisma.$executeRaw`DELETE FROM "pantry_image_usage" WHERE "day" = (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date`;
}

before(() => {
  assert.equal(env.nodeEnv, 'test');
  // Policy tests use isolated in-process counters. Redis behavior is tested separately.
  env.redisUrl = '';
});
beforeEach(async () => {
  Object.assign(env, { appEnv: 'test', pantryImageUnlimited: false, pantryImageAnalysis: true, pantryImageDailyLimit: 30, openAIKey: 'test-provider-key' });
  await clearUsage();
});
after(async () => {
  Object.assign(env, config);
  await clearUsage();
  await prisma.$disconnect();
});

test('photo availability is public, uncached, and disabled when configuration is missing', async () => {
  const enabled = await request(app).get(`${base}/analysis-capabilities`);
  assert.equal(enabled.status, 200);
  assert.equal(enabled.headers['cache-control'], 'no-store');
  assert.deepEqual(enabled.body, { data: { enabled: true }, meta: {}, error: null });
  env.openAIKey = '';
  const disabled = await request(app).get(`${base}/analysis-capabilities`);
  assert.equal(disabled.body.data.enabled, false);
  const result = await analyze();
  assert.equal(result.status, 503);
  assert.equal(result.body.error.code, 'PANTRY_IMAGE_DISABLED');
  assert.equal(await usage(), 0);
});

test('guest photo analysis forwards one sanitized image and normalizes ingredient names', async (t) => {
  const provider = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const input = JSON.parse(options.body);
    assert.equal(input.model, 'gpt-5.4');
    assert.equal(input.store, false);
    assert.equal(input.reasoning.effort, 'low');
    assert.match(input.instructions, /Mature field cucumbers.*yellow skin/);
    assert.deepEqual(input.text.format.schema.required, ['items', 'cucumberEvidence', 'waxGourdEvidence']);
    assert.equal(input.text.format.strict, true);
    const photo = input.input[0].content[0];
    assert.equal(photo.type, 'input_image');
    const image = Buffer.from(photo.image_url.split(',')[1], 'base64');
    assert.equal(image.includes(Buffer.from('JFIF')), false);
    assert.equal(image.includes(Buffer.from('GPS metadata')), false);
    assert.equal(image.subarray(0, 2).toString('hex'), 'ffd8');
    return completed(['  Trứng  gà ', 'trứng gà'], {
      cucumberEvidence: 'translucent_flesh_and_seeds',
      waxGourdEvidence: 'opaque_white_flesh_small_seed_core',
    });
  });
  const comment = Buffer.from('GPS metadata');
  const frame = Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xfe, 0, comment.length + 2]), comment, jpeg.subarray(2)]);
  const result = await analyze(frame);
  assert.equal(result.status, 200);
  assert.equal(result.headers['cache-control'], 'no-store');
  assert.deepEqual(result.body, { data: { items: ['Trứng gà', 'dưa leo', 'bí đao'] }, meta: {}, error: null });
  assert.equal(provider.mock.callCount(), 1);
  assert.equal(await usage(), 1);
});

test('whole cucumber evidence adds the missed ingredient and excludes unsupported wax gourd labels', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => completed(['Bí xanh', 'bí đao', 'Cà chua'], { cucumberEvidence: 'whole_shape_and_skin' }));
  const response = await analyze();
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.items, ['Cà chua', 'dưa leo']);
});

test('wax gourd evidence keeps genuine wax gourd and excludes unsupported cucumber labels', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => completed(['Dưa chuột'], { waxGourdEvidence: 'opaque_white_flesh_small_seed_core' }));
  const response = await analyze();
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.data.items, ['bí đao']);
});

test('invalid, oversized, and compressed requests are rejected before the provider or quota', async (t) => {
  const provider = t.mock.method(globalThis, 'fetch', async () => completed([]));
  const largeDimensions = Buffer.from(jpeg);
  const frame = largeDimensions.indexOf(Buffer.from([0xff, 0xc0]));
  largeDimensions.writeUInt16BE(1601, frame + 7);
  const cases = [
    [await analyze('{"broken":', 'application/json'), 415, 'PANTRY_IMAGE_FORMAT'],
    [await analyze(Buffer.alloc(0)), 422, 'PANTRY_IMAGE_INVALID'],
    [await analyze(Buffer.from('fake jpeg')), 422, 'PANTRY_IMAGE_INVALID'],
    [await analyze(jpeg.subarray(0, -2)), 422, 'PANTRY_IMAGE_INVALID'],
    [await analyze(largeDimensions), 422, 'PANTRY_IMAGE_INVALID'],
    [await analyze(Buffer.alloc(MAX_PANTRY_IMAGE_BYTES + 1)), 413, 'PANTRY_IMAGE_TOO_LARGE'],
    [await analyze().set('Content-Encoding', 'gzip'), 415, 'PANTRY_IMAGE_FORMAT'],
  ];
  for (const [response, status, code] of cases) {
    assert.equal(response.status, status);
    assert.equal(response.body.error.code, code);
    assert.equal(response.headers['cache-control'], 'no-store');
  }
  assert.equal(provider.mock.callCount(), 0);
  assert.equal(await usage(), 0);
});

test('empty results succeed and unusable provider responses fail without leaking details', async (t) => {
  const responses = [
    () => completed([]),
    () => completed(['tỏi, hành']),
    () => Response.json({ status: 'incomplete', output: [] }),
    () => Response.json({ status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'refusal' }] }] }),
    () => new Response('private upstream error', { status: 429 }),
    () => { throw new DOMException('private timeout info', 'TimeoutError'); },
  ];
  t.mock.method(globalThis, 'fetch', async () => responses.shift()());
  const empty = await analyze();
  assert.equal(empty.status, 200);
  assert.deepEqual(empty.body.data, { items: [] });
  for (let index = 0; index < 5; index += 1) {
    const error = await analyze();
    assert.equal(error.status, 503);
    assert.deepEqual(error.body.error, { code: 'PANTRY_IMAGE_UNAVAILABLE', message: 'Image analysis is temporarily unavailable' });
  }
  assert.equal(await usage(), 6);
});

test('concurrent guests cannot exceed the shared daily quota', async (t) => {
  Object.assign(env, { appEnv: 'production', pantryImageUnlimited: true, pantryImageDailyLimit: 2 });
  const provider = t.mock.method(globalThis, 'fetch', async () => completed(['Cà chua']));
  const results = await Promise.all(Array.from({ length: 8 }, () => analyze()));
  assert.equal(results.filter(({ status }) => status === 200).length, 2);
  const limited = results.filter(({ status }) => status === 429);
  assert.equal(limited.length, 6);
  for (const response of limited) {
    assert.equal(response.body.error.code, 'PANTRY_IMAGE_DAILY_LIMIT');
    assert.equal(Number(response.headers['retry-after']), response.body.error.details.retryAfterSeconds);
  }
  assert.equal(provider.mock.callCount(), 2);
  assert.equal(await usage(), 2);
});

test('the sixth request from the same IP is rejected before reserving another provider call', async (t) => {
  const previous = env.nodeEnv;
  Object.assign(env, { appEnv: 'production', pantryImageUnlimited: true });
  env.nodeEnv = 'development'; // Exercise the normal limit instead of the expanded test limit.
  try {
    const provider = t.mock.method(globalThis, 'fetch', async () => completed([]));
    for (let index = 0; index < 5; index += 1) assert.equal((await analyze()).status, 200);
    const limited = await analyze();
    assert.equal(limited.status, 429);
    assert.equal(limited.body.error.code, 'RATE_LIMITED');
    assert.ok(Number(limited.headers['retry-after']) > 0);
    assert.equal(provider.mock.callCount(), 5);
    assert.equal(await usage(), 5);
  } finally {
    env.nodeEnv = previous;
  }
});

test('staging can bypass both photo limits with an explicit flag', async (t) => {
  Object.assign(env, { appEnv: 'staging', pantryImageUnlimited: true, pantryImageDailyLimit: 0 });
  const previous = env.nodeEnv;
  env.nodeEnv = 'development';
  try {
    const provider = t.mock.method(globalThis, 'fetch', async () => completed(['Cà chua']));
    const capability = await request(app).get(`${base}/analysis-capabilities`);
    assert.equal(capability.body.data.enabled, true);
    for (let index = 0; index < 6; index += 1) assert.equal((await analyze()).status, 200);
    assert.equal(provider.mock.callCount(), 6);
    assert.equal(await usage(), 0);
  } finally {
    env.nodeEnv = previous;
  }
});
