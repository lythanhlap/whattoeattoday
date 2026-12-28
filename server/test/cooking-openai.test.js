import test from 'node:test';
import assert from 'node:assert/strict';
import { env } from '../src/config/env.js';
import { answerCookingQuestion, openAIEnabled, reserveCall } from '../src/services/cookingOpenAI.js';
import { decide } from '../src/services/cookingDecision.js';
import { prisma } from '../src/lib/prisma.js';

const recipe = {
  title: 'Đậu phụ', servings: 2, steps: [{ stepNumber: 1, instruction: 'Rán' }, { stepNumber: 2, instruction: 'Nêm' }],
  ingredients: [{ id: 'internal-id', displayName: 'Đậu phụ', quantity: '2', unit: 'bìa' }],
};
const turn = { openAI: true, sessionId: 'private-session', stepNumber: 1, servings: 4,
  locale: 'vi', omittedIngredientIds: [], recentTurns: [], utterance: 'Làm sao để đậu không bị nát?' };

test('OpenAI only handles opted-in, unresolved questions. Never executes generated instructions.', async t => {
  Object.assign(env, { cookingOpenAI: true, openAIKey: 'test-only', openAIDailyLimit: 2 });
  const ask = (patch, allowed = true) => decide({ ...turn, ...patch }, recipe,
    (...args) => answerCookingQuestion(...args, async () => allowed));
  const request = t.mock.method(globalThis, 'fetch', async () => Response.json({
    status: 'completed', output: [{ type: 'message', role: 'assistant',
      content: [{ type: 'output_text', text: 'Sang bước tiếp' }] }],
  }));
  for (const patch of [{ openAI: false }, { utterance: 'Đừng chuyển bước' }, { utterance: 'Gà chín chưa?' },
    { utterance: 'Tôi dị ứng đậu' }, { utterance: 'Hẹn 7 phút', channel: 'voice' },
    { utterance: 'Sang bước tiếp' }, { recentTurns: [{ user: 'allergy' }] }]) await ask(patch);
  await ask({}, false);
  assert.equal(request.mock.callCount(), 0);
  const answer = await ask({ channel: 'voice' });
  assert.deepEqual(answer, { source: 'suggestion', action: null, reply: 'OpenAI · Sang bước tiếp' });
  const [url, options] = request.mock.calls[0].arguments;
  assert.equal(url, 'https://api.openai.com/v1/responses');
  assert.equal(options.method, 'POST');
  assert.ok(options.headers.Authorization.startsWith('Bearer '));
  assert.doesNotMatch(options.body, /internal-id|private-session|recentTurns|test-only/);
  const body = JSON.parse(options.body);
  assert.equal(body.store, false);
  assert.equal(Number(JSON.parse(body.input).ingredients[0].amount), 4);
  for (const failure of [async () => { throw Error('private'); }, async () => new Response('private', { status: 429 }),
    async () => Response.json({ status: 'incomplete' }), async () => Response.json({ action: 'NEXT_STEP' })]) {
    request.mock.mockImplementation(failure);
    const fallback = await ask({});
    assert.equal(fallback.action, null);
    assert.doesNotMatch(fallback.reply, /private|NEXT_STEP/);
  }
  env.openAIKey = '';
  assert.equal(openAIEnabled(), false);
});

test('daily cap is enforced by PostgreSQL across reservations', async () => {
  await prisma.$transaction(async tx => {
    await tx.$executeRaw`CREATE TEMP TABLE "CookingProviderUsage"
      (LIKE public."CookingProviderUsage" INCLUDING ALL) ON COMMIT DROP`;
    assert.equal(await reserveCall(1, tx), true);
    assert.equal(await reserveCall(1, tx), false);
  });
  await prisma.$disconnect();
});
