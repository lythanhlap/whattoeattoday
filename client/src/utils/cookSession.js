import { TIMER_STATUS, settleTimer } from './cookTimer.js';

export const SESSION_VERSION = 1;
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const SESSION_STORAGE_PREFIX = 'bepnha.cook-session:';

export function cookSessionKey(recipeId) {
  return `${SESSION_STORAGE_PREFIX}${recipeId}`;
}

/** Rebuild a stored timer, dropping malformed values and settling expired timers. */
export function normalizeTimer(timer, now = Date.now()) {
  if (!timer || typeof timer !== 'object') return null;
  const targetAt = Number(timer.targetAt);
  const durationSeconds = Math.round(Number(timer.durationSeconds));
  if (!Number.isFinite(targetAt) || !Number.isFinite(durationSeconds) || durationSeconds <= 0) return null;

  let normalized = {
    id: String(timer.id || `timer-${targetAt}`),
    label: String(timer.label || ''),
    stepNumber: Number.isInteger(timer.stepNumber) ? timer.stepNumber : null,
    durationSeconds,
    targetAt,
    pausedRemainingMs: timer.pausedRemainingMs == null
      ? null
      : Math.max(0, Math.round(Number(timer.pausedRemainingMs))),
    status: Object.values(TIMER_STATUS).includes(timer.status) ? timer.status : TIMER_STATUS.RUNNING,
  };

  if (normalized.status === TIMER_STATUS.PAUSED && !(normalized.pausedRemainingMs > 0)) {
    normalized = { ...normalized, status: TIMER_STATUS.DONE, pausedRemainingMs: null };
  }
  return settleTimer(normalized, now);
}

/**
 * Validate a stored session. Expired, foreign, and already-finished sessions
 * are rejected so they cannot be resumed by mistake.
 */
export function normalizeSession(saved, recipeId, now = Date.now()) {
  if (!saved || saved.version !== SESSION_VERSION || saved.recipeId !== recipeId) return null;
  if (!Number.isFinite(Number(saved.updatedAt)) || now - Number(saved.updatedAt) > SESSION_TTL_MS) return null;
  if (Number.isFinite(Number(saved.finishedAt)) && Number(saved.finishedAt) > 0) return null;

  const completedSteps = Array.isArray(saved.completedSteps)
    ? [...new Set(saved.completedSteps.filter((value) => Number.isInteger(value)))]
    : [];

  return {
    stepIndex: Math.max(0, Number.isInteger(saved.stepIndex) ? saved.stepIndex : 0),
    completedSteps,
    timer: normalizeTimer(saved.timer, now),
    muted: Boolean(saved.muted),
    startedAt: Number.isFinite(Number(saved.startedAt)) ? Number(saved.startedAt) : now,
    finishedAt: null,
  };
}

export function createFreshSession(now = Date.now(), muted = false) {
  return {
    stepIndex: 0,
    completedSteps: [],
    timer: null,
    muted,
    startedAt: now,
    finishedAt: null,
  };
}

export function isResumable(session) {
  return Boolean(session)
    && !session.finishedAt
    && (session.stepIndex > 0 || session.completedSteps.length > 0 || Boolean(session.timer));
}

/** A session with nothing worth resuming should not take up storage. */
export function hasCookProgress(session) {
  return Boolean(session)
    && !session.finishedAt
    && (session.stepIndex > 0 || session.completedSteps.length > 0 || Boolean(session.timer));
}
