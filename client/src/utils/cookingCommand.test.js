import assert from 'node:assert/strict';
import test from 'node:test';
import { beginTiming, recordLatency, buildTurn, matchesTurn, clearFinalSpeech } from '../features/recipes/cooking/assistant.js';
import { createFreshSession } from './cookSession.js';
import { applyCommand } from './cookingCommand.js';

const steps = [{ stepNumber: 1 }, { stepNumber: 2 }];
const initial = { sessionId: 'a', revision: 0, session: createFreshSession(1) };
const meta = { sessionId: 'a', revision: 0, turnId: 'one' };
const run = (state, action, turn) => applyCommand(state, steps, action, 1000, turn);
const next = { type: 'NEXT_STEP' };
const start = { type: 'START_TIMER', minutes: 5 };

test('manual and assistant actions share one timer and preserve its origin', () => {
  let manual = run(initial, { type: 'START_TIMER', durationSeconds: 300 });
  let assisted = run(initial, start, meta);
  assert.equal(assisted.session.timer.targetAt, 301000);
  assert.equal(run(assisted, start, meta), assisted);
  for (const type of ['NEXT_STEP', 'PAUSE_TIMER', 'ADD_MINUTE', 'RESUME_TIMER', 'PREV_STEP']) {
    assert.deepEqual(assisted.session, manual.session);
    assert.equal(assisted.session.timer.stepNumber, 1);
    const turn = { ...meta, revision: assisted.revision, turnId: type };
    manual = run(manual, { type });
    assisted = run(assisted, { type }, turn);
    assert.equal(run(assisted, { type }, turn), assisted);
  }
  assert.equal(assisted.session.timer.targetAt, 361000);
  assert.deepEqual(assisted.session, manual.session);
});

test('reject stale, foreign, malformed and destructive commands', () => {
  const last = run(initial, next);
  for (const action of [next, { type: 'FINISH' }, { type: 'RESET' }, { ...start, extra: 1 },
    ...[0, 181, 1.5, '5'].map(minutes => ({ ...start, minutes }))]) {
    assert.equal(run(last, action, { ...meta, revision: 1 }), last);
  }
  assert.equal(run(last, start, meta), last);
  assert.equal(run(initial, start, { ...meta, sessionId: 'b' }), initial);
  assert.equal(run(last, { type: 'FINISH' }).session.finishedAt, 1000);
  const running = run(initial, start, meta);
  const paused = run(running, { type: 'PAUSE_TIMER' });
  for (const state of [running, paused]) {
    assert.equal(run(state, start, { ...meta, revision: state.revision, turnId: 'two' }), state);
  }
});

test('only the pending text turn can acknowledge the five-minute command', () => {
  const recipe = { slug: 'test', updatedAt: new Date(0).toISOString() };
  const session = { ...initial, currentStep: steps[0], timer: null };
  const turn = buildTurn(session, recipe, 3, ' Hẹn 5 phút ', 'vi');
  assert.equal(turn.utterance, 'Hẹn 5 phút');
  assert.equal(turn.servings, 3);
  assert.equal(turn.stepNumber, 1);
  const result = { error: null, meta: { ...meta, turnId: turn.turnId } };
  assert.ok(matchesTurn(result, turn));
  for (const patch of [{ sessionId: 'other' }, { revision: 1 }, { turnId: 'other' }]) {
    assert.equal(matchesTurn(result, { ...turn, ...patch }), false);
  }
  assert.equal(matchesTurn({ ...result, error: {} }, turn), false);
  const applied = run(initial, start, result.meta);
  assert.equal(applied.lastTurnId, turn.turnId);
  assert.equal(applied.session.timer.durationSeconds, 300);
});

test('approval binds exact action, turn, step, timer and deadline', () => {
  const action = { type: 'OMIT_INGREDIENT', ingredientId: 'onion' };
  const rows = [{ id: 'onion' }];
  const approval = { meta, action, stepNumber: 1, expiresAt: 30000 };
  const apply = (state, now, permit) => applyCommand(state, steps, action, now, meta, rows, permit);
  for (const permit of [null, { ...approval, stepNumber: 2 }, { ...approval, timerId: 'other' },
    { ...approval, action: { ...action } }]) assert.equal(apply(initial, 1, permit), initial);
  assert.equal(apply(initial, 30000, approval), initial);
  const changed = apply(initial, 29999, approval);
  assert.deepEqual(changed.session.omittedIngredientIds, ['onion']);
  assert.equal(apply(changed, 29999, approval), changed);
  const running = run(initial, start, meta);
  const turn = { ...meta, revision: 1, turnId: 'new' };
  const replace = { ...approval, action: start, meta: turn, timerId: running.session.timer.id };
  assert.equal(applyCommand(running, steps, start, 2000, turn, rows, replace).session.timer.targetAt, 302000);
});

test('TC23 rejects partial, ambiguous and low-confidence speech', () => {
  const result = { isFinal: true, 0: { transcript: 'Hẹn 5 phút', confidence: 0.98 } };
  assert.equal(clearFinalSpeech(result), 'Hẹn 5 phút');
  assert.equal(clearFinalSpeech({ ...result, isFinal: false }), null);
  assert.equal(clearFinalSpeech({ ...result, 1: { transcript: 'Hẹn 15 phút' } }), null);
  assert.equal(clearFinalSpeech({ ...result, 0: { ...result[0], confidence: 0.3 } }), null);
});

test('TC16/25 replay and pause, extend, resume, expire, restart without moving', () => {
  const started = run(initial, start, meta);
  const replay = applyCommand(started, steps, start, 9000, meta);
  assert.strictEqual(replay.session.timer, started.session.timer);
  let state = started;
  const act = (type, now) => {
    state = applyCommand(state, steps, { type }, now, { ...meta, revision: state.revision, turnId: type + now });
  };
  act('PAUSE_TIMER', 181000);
  assert.equal(state.session.timer.pausedRemainingMs, 120000);
  act('ADD_MINUTE', 190000);
  assert.equal(state.session.timer.pausedRemainingMs, 180000);
  assert.equal(state.session.timer.status, 'paused');
  act('RESUME_TIMER', 300000);
  assert.equal(state.session.timer.targetAt, 480000);
  state = applyCommand(state, steps, { type: 'EXPIRE' }, 480000);
  assert.equal(state.session.timer.status, 'done');
  act('ADD_MINUTE', 500000);
  assert.equal(state.session.timer.targetAt, 560000);
  assert.equal(state.session.stepIndex, 0);
});

test('turn timing measures rendering and first speech separately without invented timestamps', () => {
  const rows = [];
  const track = (...args) => rows.push(args);
  const timing = beginTiming('voice', 20, 'wifi');
  timing.submitted = 180;
  recordLatency(timing, 'display', track, 200);
  recordLatency(timing, 'speech', track, 350);
  recordLatency(timing, 'speech', track, 900);
  recordLatency(beginTiming('text', 0, 'wifi'), 'speech', track, 300);
  recordLatency(beginTiming('voice', undefined, 'untrusted'), 'speech', track, 440);
  assert.deepEqual(rows, [
    ['turn_latency', 'display', { channel: 'voice', network: 'wifi', durationMs: 20 }],
    ['turn_latency', 'speech', { channel: 'voice', network: 'wifi', durationMs: 330 }],
    ['turn_latency', 'speech', { channel: 'voice', network: 'unknown', durationMs: null }],
  ]);
});
