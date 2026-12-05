const MINUTE_MS = 60_000;

export const TIMER_STATUS = Object.freeze({
  RUNNING: 'running',
  PAUSED: 'paused',
  DONE: 'done',
});

function toNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clampRemaining(value) {
  return Math.max(0, Math.round(toNumber(value)));
}

export function normalizeDurationSeconds(value) {
  const seconds = Math.round(toNumber(value));
  return Math.max(1, seconds);
}

/**
 * Create a running timer anchored to a wall-clock timestamp so browser
 * throttling in a background tab cannot make the countdown drift.
 */
export function createTimer({ label = '', stepNumber = null, durationSeconds, now = Date.now(), id } = {}) {
  const seconds = normalizeDurationSeconds(durationSeconds);
  return {
    id: id || `timer-${now}-${Math.random().toString(36).slice(2, 8)}`,
    label: String(label),
    stepNumber: Number.isInteger(stepNumber) ? stepNumber : null,
    durationSeconds: seconds,
    targetAt: now + seconds * 1000,
    pausedRemainingMs: null,
    status: TIMER_STATUS.RUNNING,
  };
}

export function getRemainingMs(timer, now = Date.now()) {
  if (!timer) return 0;
  if (timer.status === TIMER_STATUS.PAUSED) return clampRemaining(timer.pausedRemainingMs);
  if (timer.status === TIMER_STATUS.DONE) return 0;
  return clampRemaining(toNumber(timer.targetAt) - now);
}

export function isTimerDone(timer, now = Date.now()) {
  return Boolean(timer)
    && timer.status === TIMER_STATUS.RUNNING
    && now >= toNumber(timer.targetAt);
}

/** Return the timer in its correct terminal state without mutating the input. */
export function settleTimer(timer, now = Date.now()) {
  if (!timer || timer.status !== TIMER_STATUS.RUNNING) return timer;
  if (now < toNumber(timer.targetAt)) return timer;
  return { ...timer, status: TIMER_STATUS.DONE, pausedRemainingMs: null };
}

export function pauseTimer(timer, now = Date.now()) {
  if (!timer || timer.status !== TIMER_STATUS.RUNNING) return timer;
  const remaining = clampRemaining(toNumber(timer.targetAt) - now);
  if (remaining <= 0) {
    return { ...timer, status: TIMER_STATUS.DONE, pausedRemainingMs: null };
  }
  return { ...timer, status: TIMER_STATUS.PAUSED, pausedRemainingMs: remaining };
}

export function resumeTimer(timer, now = Date.now()) {
  if (!timer || timer.status !== TIMER_STATUS.PAUSED) return timer;
  const remaining = clampRemaining(timer.pausedRemainingMs);
  if (remaining <= 0) {
    return { ...timer, status: TIMER_STATUS.DONE, pausedRemainingMs: null };
  }
  return { ...timer, status: TIMER_STATUS.RUNNING, targetAt: now + remaining, pausedRemainingMs: null };
}

/**
 * Add minutes to a timer. A paused timer stays paused; a finished timer
 * starts again with the added time.
 */
export function addMinutes(timer, minutes, now = Date.now()) {
  if (!timer) return timer;
  const delta = Math.round(toNumber(minutes) * MINUTE_MS);
  if (delta <= 0) return timer;

  if (timer.status === TIMER_STATUS.PAUSED) {
    return { ...timer, pausedRemainingMs: clampRemaining(timer.pausedRemainingMs) + delta };
  }
  if (timer.status === TIMER_STATUS.DONE) {
    return { ...timer, status: TIMER_STATUS.RUNNING, targetAt: now + delta, pausedRemainingMs: null };
  }
  const target = Math.max(now, toNumber(timer.targetAt)) + delta;
  return { ...timer, targetAt: target, pausedRemainingMs: null };
}

export function resetTimer(timer, now = Date.now()) {
  if (!timer) return timer;
  return {
    ...timer,
    status: TIMER_STATUS.RUNNING,
    targetAt: now + timer.durationSeconds * 1000,
    pausedRemainingMs: null,
  };
}

export function formatTimer(remainingMs) {
  const totalSeconds = Math.max(0, Math.ceil(toNumber(remainingMs) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value) => String(value).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** Fraction of the timer still left, clamped for use in a conic gradient. */
export function timerRemainingRatio(timer, now = Date.now()) {
  if (!timer) return 0;
  if (timer.status === TIMER_STATUS.DONE) return 0;
  const total = Math.max(1, timer.durationSeconds * 1000);
  return Math.min(1, Math.max(0, getRemainingMs(timer, now) / total));
}

export function formatElapsed(ms) {
  const totalMinutes = Math.max(0, Math.round(toNumber(ms) / MINUTE_MS));
  if (totalMinutes < 1) return { hours: 0, minutes: 0 };
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
  };
}
