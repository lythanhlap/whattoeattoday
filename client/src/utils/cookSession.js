import { TIMER_STATUS, settleTimer } from './cookTimer.js';

export const SESSION_VERSION = 2;
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
export const SESSION_STORAGE_PREFIX = 'bepnha.cook-session:';

export function cookSessionKey(recipeId, owner) {
  if (owner) return `${SESSION_STORAGE_PREFIX}${owner}:${recipeId}`;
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
  if (!saved || ![1, SESSION_VERSION].includes(saved.version) || saved.recipeId !== recipeId) return null;
  if (!Number.isFinite(Number(saved.updatedAt)) || Number(saved.updatedAt) > now || now - Number(saved.updatedAt) > SESSION_TTL_MS) return null;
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
    && (session.stepIndex > 0 || session.completedSteps.length > 0 || Boolean(session.timer)
      || session.servingsChanged === true || session.omittedIngredientIds?.length > 0);
}

/** A session with nothing worth resuming should not take up storage. */
export function hasCookProgress(session) {
  return isResumable(session);
}

export function restoreContext(saved, recipe, servings, now) {
  const session = normalizeSession(saved, recipe.id, now);
  if (!session) return null;
  const legacy = saved.version === 1;
  const changed = !legacy && saved.recipeUpdatedAt !== recipe.updatedAt;
  const keep = !legacy && !changed;
  const ids = keep && Array.isArray(saved.omittedIngredientIds) ? saved.omittedIngredientIds : [];
  const restored = {
    ...session,
    stepIndex: Math.min(session.stepIndex, Math.max(recipe.steps.length - 1, 0)),
    completedSteps: session.completedSteps.filter(number => recipe.steps.some(step => step.stepNumber === number)),
    servings: keep && Number.isInteger(saved.servings) && saved.servings > 0 ? saved.servings : servings,
    servingsChanged: keep && saved.servingsChanged === true,
    omittedIngredientIds: [...new Set(ids.filter(id => recipe.ingredients?.some(row => row.id === id)))].slice(0, 20),
  };
  if (restored.timer && !recipe.steps.some(step => step.stepNumber === restored.timer.stepNumber)) {
    restored.timer.stepNumber = null;
  }
  if (changed && restored.timer) {
    restored.timer.label = 'Phiên trước · ' + restored.timer.label.replace(/^Phiên trước · /, '');
    restored.timer.stepNumber = null;
  }
  return isResumable(restored) ? { session: restored, changed, legacy } : null;
}

export function clearCookingSessions(owner) {
  try {
    const prefix = owner ? SESSION_STORAGE_PREFIX + owner + ':' : SESSION_STORAGE_PREFIX;
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(prefix) && !key.slice(prefix.length).includes(':')) window.localStorage.removeItem(key);
    }
  } catch { /* Storage is optional. */ }
}
