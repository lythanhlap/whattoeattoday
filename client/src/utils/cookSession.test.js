import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SESSION_TTL_MS,
  SESSION_VERSION,
  cookSessionKey,
  createFreshSession,
  hasCookProgress,
  isResumable,
  normalizeSession,
  normalizeTimer,
  restoreContext,
} from './cookSession.js';
import { TIMER_STATUS } from './cookTimer.js';

const NOW = 1_700_000_000_000;

function storedSession(overrides = {}) {
  return {
    version: SESSION_VERSION,
    recipeId: 'recipe-1',
    stepIndex: 1,
    completedSteps: [1],
    timer: null,
    muted: false,
    startedAt: NOW - 60_000,
    finishedAt: null,
    updatedAt: NOW - 1_000,
    ...overrides,
  };
}

test('cookSessionKey is scoped to the recipe id', () => {
  assert.equal(cookSessionKey('abc'), 'bepnha.cook-session:abc');
});

test('normalizeSession restores a valid in-progress session', () => {
  const session = normalizeSession(storedSession(), 'recipe-1', NOW);
  assert.deepEqual(session, {
    stepIndex: 1,
    completedSteps: [1],
    timer: null,
    muted: false,
    startedAt: NOW - 60_000,
    finishedAt: null,
  });
});

test('normalizeSession rejects foreign, expired and finished sessions', () => {
  assert.equal(normalizeSession(storedSession(), 'recipe-2', NOW), null);
  assert.equal(normalizeSession(storedSession({ version: 99 }), 'recipe-1', NOW), null);
  assert.equal(normalizeSession(storedSession({ updatedAt: NOW - SESSION_TTL_MS - 1 }), 'recipe-1', NOW), null);
  assert.equal(normalizeSession(storedSession({ finishedAt: NOW - 1_000 }), 'recipe-1', NOW), null);
});

test('normalizeSession dedupes completed steps and clamps a negative index', () => {
  const session = normalizeSession(
    storedSession({ stepIndex: -4, completedSteps: [1, 1, '2', 2, 3] }),
    'recipe-1',
    NOW,
  );
  assert.equal(session.stepIndex, 0);
  assert.deepEqual(session.completedSteps, [1, 2, 3]);
});

test('normalizeTimer drops malformed timers', () => {
  assert.equal(normalizeTimer(null, NOW), null);
  assert.equal(normalizeTimer({ targetAt: 'later', durationSeconds: 60 }, NOW), null);
  assert.equal(normalizeTimer({ targetAt: NOW + 60_000, durationSeconds: 0 }, NOW), null);
});

test('normalizeTimer settles an expired running timer and keeps a live one running', () => {
  const expired = normalizeTimer({ targetAt: NOW - 1, durationSeconds: 60 }, NOW);
  assert.equal(expired.status, TIMER_STATUS.DONE);

  const live = normalizeTimer({ targetAt: NOW + 60_000, durationSeconds: 120 }, NOW);
  assert.equal(live.status, TIMER_STATUS.RUNNING);
  assert.equal(live.stepNumber, null);
});

test('normalizeTimer turns a paused timer with no remaining time into done', () => {
  const timer = normalizeTimer({
    targetAt: NOW + 60_000,
    durationSeconds: 120,
    status: TIMER_STATUS.PAUSED,
    pausedRemainingMs: 0,
  }, NOW);
  assert.equal(timer.status, TIMER_STATUS.DONE);
  assert.equal(timer.pausedRemainingMs, null);
});

test('createFreshSession starts at step one without a timer', () => {
  const session = createFreshSession(NOW, true);
  assert.deepEqual(session, {
    stepIndex: 0,
    completedSteps: [],
    timer: null,
    muted: true,
    startedAt: NOW,
    finishedAt: null,
  });
  assert.equal(isResumable(session), false);
  assert.equal(hasCookProgress(session), false);
});

test('isResumable and hasCookProgress recognise real progress only', () => {
  const withStep = createFreshSession(NOW);
  withStep.stepIndex = 2;
  assert.equal(isResumable(withStep), true);
  assert.equal(hasCookProgress(withStep), true);

  const withTimer = createFreshSession(NOW);
  withTimer.timer = { id: 't', status: TIMER_STATUS.RUNNING };
  assert.equal(isResumable(withTimer), true);
  assert.equal(hasCookProgress(withTimer), true);

  const finished = { ...withStep, finishedAt: NOW };
  assert.equal(isResumable(finished), false);
  assert.equal(hasCookProgress(finished), false);
});

test('v2 keeps first-step customizations isolated and resets them for a changed recipe or v1', () => {
  const recipe = { id: 'recipe-1', updatedAt: 'today', steps: [{}, {}], ingredients: [{ id: 'onion' }] };
  const saved = storedSession({ stepIndex: 0, completedSteps: [], recipeUpdatedAt: 'today',
    servings: 6, omittedIngredientIds: ['onion', 'unknown', 'onion'] });
  const restored = restoreContext(saved, recipe, 3, NOW);
  assert.equal(restored.session.servings, 6);
  assert.deepEqual(restored.session.omittedIngredientIds, ['onion']);
  assert.ok(hasCookProgress(restored.session));
  assert.notEqual(cookSessionKey(recipe.id, 'a'), cookSessionKey(recipe.id, 'b'));
  assert.notEqual(cookSessionKey(recipe.id), cookSessionKey(recipe.id, 'a'));
  for (const patch of [{ version: 1 }, { recipeUpdatedAt: 'yesterday' }]) {
    const result = restoreContext({ ...saved, ...patch, stepIndex: 1,
      timer: { targetAt: NOW - 1, durationSeconds: 300 } }, recipe, 3, NOW);
    assert.equal(result.session.timer.status, 'done');
    assert.equal(result.session.servings, 3);
    assert.deepEqual(result.session.omittedIngredientIds, []);
  }
});

test('TC27 v1 is rejected after twelve hours and a new recipe detaches old timers', () => {
  const recipe = { id: 'recipe-1', updatedAt: 'new', steps: [{ stepNumber: 1 }], ingredients: [] };
  assert.equal(restoreContext(storedSession({ version: 1, updatedAt: NOW - SESSION_TTL_MS - 1 }), recipe, 2, NOW), null);
  const timer = { stepNumber: 1, targetAt: NOW + 60000, durationSeconds: 60, label: 'Step 1' };
  const { session } = restoreContext(storedSession({ recipeUpdatedAt: 'old', timer }), recipe, 2, NOW);
  assert.equal(session.timer.stepNumber, null);
  assert.equal(session.timer.targetAt, timer.targetAt);
  assert.equal(session.stepIndex, 0);
});
