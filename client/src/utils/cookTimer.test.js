import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TIMER_STATUS,
  addMinutes,
  createTimer,
  formatElapsed,
  formatTimer,
  getRemainingMs,
  isTimerDone,
  normalizeDurationSeconds,
  pauseTimer,
  resetTimer,
  resumeTimer,
  settleTimer,
  timerRemainingRatio,
} from './cookTimer.js';

const NOW = 1_700_000_000_000;

function timer(overrides = {}) {
  return {
    ...createTimer({ label: 'Bước 1', stepNumber: 1, durationSeconds: 600, now: NOW, id: 't1' }),
    ...overrides,
  };
}

test('normalizeDurationSeconds keeps a minimum of one second', () => {
  assert.equal(normalizeDurationSeconds(0), 1);
  assert.equal(normalizeDurationSeconds(-5), 1);
  assert.equal(normalizeDurationSeconds('12.6'), 13);
  assert.equal(normalizeDurationSeconds(undefined), 1);
});

test('createTimer anchors the target to wall-clock time', () => {
  const created = createTimer({ label: 'Bước 2', stepNumber: 2, durationSeconds: 90, now: NOW, id: 'abc' });
  assert.equal(created.id, 'abc');
  assert.equal(created.label, 'Bước 2');
  assert.equal(created.stepNumber, 2);
  assert.equal(created.targetAt, NOW + 90_000);
  assert.equal(created.status, TIMER_STATUS.RUNNING);
});

test('getRemainingMs handles running, paused and finished timers', () => {
  const running = timer();
  assert.equal(getRemainingMs(running, NOW + 10_000), 590_000);
  assert.equal(getRemainingMs(running, NOW + 900_000), 0);
  assert.equal(getRemainingMs({ ...running, status: TIMER_STATUS.PAUSED, pausedRemainingMs: 42_000 }, NOW), 42_000);
  assert.equal(getRemainingMs({ ...running, status: TIMER_STATUS.DONE }, NOW), 0);
  assert.equal(getRemainingMs(null, NOW), 0);
});

test('settleTimer marks an expired running timer as done without mutating it', () => {
  const running = timer();
  const stillRunning = settleTimer(running, NOW + 1000);
  assert.equal(stillRunning, running);

  const done = settleTimer(running, NOW + 600_000);
  assert.equal(done.status, TIMER_STATUS.DONE);
  assert.equal(running.status, TIMER_STATUS.RUNNING);
  assert.equal(isTimerDone(running, NOW + 600_000), true);
  assert.equal(isTimerDone(running, NOW + 1000), false);
});

test('pause and resume keep the remaining time stable', () => {
  const running = timer();
  const paused = pauseTimer(running, NOW + 60_000);
  assert.equal(paused.status, TIMER_STATUS.PAUSED);
  assert.equal(paused.pausedRemainingMs, 540_000);
  assert.equal(running.status, TIMER_STATUS.RUNNING);

  const resumed = resumeTimer(paused, NOW + 200_000);
  assert.equal(resumed.status, TIMER_STATUS.RUNNING);
  assert.equal(resumed.targetAt, NOW + 200_000 + 540_000);
  assert.equal(resumed.pausedRemainingMs, null);
});

test('pausing after expiry settles to done', () => {
  const paused = pauseTimer(timer(), NOW + 600_000);
  assert.equal(paused.status, TIMER_STATUS.DONE);
  assert.equal(paused.pausedRemainingMs, null);
});

test('addMinutes extends running timers, paused timers and restarts done timers', () => {
  const running = timer();
  assert.equal(addMinutes(running, 1, NOW + 10_000).targetAt, NOW + 660_000);

  const paused = { ...running, status: TIMER_STATUS.PAUSED, pausedRemainingMs: 120_000 };
  const pausedPlus = addMinutes(paused, 1, NOW + 10_000);
  assert.equal(pausedPlus.status, TIMER_STATUS.PAUSED);
  assert.equal(pausedPlus.pausedRemainingMs, 180_000);

  const done = { ...running, status: TIMER_STATUS.DONE };
  const restarted = addMinutes(done, 2, NOW + 700_000);
  assert.equal(restarted.status, TIMER_STATUS.RUNNING);
  assert.equal(restarted.targetAt, NOW + 700_000 + 120_000);
  assert.equal(addMinutes(running, 0, NOW), running);
});

test('resetTimer restarts the original duration', () => {
  const done = { ...timer(), status: TIMER_STATUS.DONE };
  const reset = resetTimer(done, NOW + 900_000);
  assert.equal(reset.status, TIMER_STATUS.RUNNING);
  assert.equal(reset.targetAt, NOW + 900_000 + 600_000);
});

test('formatTimer pads minutes and adds hours when needed', () => {
  assert.equal(formatTimer(0), '00:00');
  assert.equal(formatTimer(-1000), '00:00');
  assert.equal(formatTimer(59_000), '00:59');
  assert.equal(formatTimer(59_001), '01:00');
  assert.equal(formatTimer(3_600_000), '1:00:00');
  assert.equal(formatTimer(3_661_000), '1:01:01');
});

test('timerRemainingRatio moves from one to zero', () => {
  const running = timer();
  assert.equal(timerRemainingRatio(running, NOW), 1);
  assert.equal(timerRemainingRatio(running, NOW + 300_000), 0.5);
  assert.equal(timerRemainingRatio(running, NOW + 600_000), 0);
  assert.equal(timerRemainingRatio({ ...running, status: TIMER_STATUS.DONE }, NOW), 0);
});

test('formatElapsed returns whole hours and minutes', () => {
  assert.deepEqual(formatElapsed(0), { hours: 0, minutes: 0 });
  assert.deepEqual(formatElapsed(45_000), { hours: 0, minutes: 1 });
  assert.deepEqual(formatElapsed(59 * 60_000), { hours: 0, minutes: 59 });
  assert.deepEqual(formatElapsed((60 + 23) * 60_000), { hours: 1, minutes: 23 });
});
