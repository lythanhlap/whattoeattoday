import { useCallback, useEffect, useMemo, useState } from 'react';
import { applyCommand } from '../../../utils/cookingCommand.js';
import {
  SESSION_VERSION,
  cookSessionKey,
  createFreshSession,
  hasCookProgress,
  isResumable,
  restoreContext,
} from '../../../utils/cookSession.js';
import { unlockChime } from './chime.js';

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readSession(key, recipe, servings) {
  try {
    return restoreContext(JSON.parse(getStorage()?.getItem(key) ?? 'null'), recipe, servings, Date.now());
  } catch { return null; }
}

export function useCookingSession(recipe, servings, owner) {
  const steps = useMemo(() => (Array.isArray(recipe?.steps) ? recipe.steps : []), [recipe?.steps]);
  const key = cookSessionKey(recipe.id, owner);
  const [storageFailed, setStorageFailed] = useState(() => !getStorage());
  const [initial] = useState(() => readSession(key, recipe, servings));
  const [state, setState] = useState(() => ({
    sessionId: globalThis.crypto?.randomUUID?.(), revision: 0,
    session: initial?.session ?? { ...createFreshSession(), servings, omittedIngredientIds: [] },
  }));
  const { session } = state;
  const [showResume, setShowResume] = useState(() => isResumable(initial?.session));

  const currentStep = steps[Math.min(session.stepIndex, Math.max(0, steps.length - 1))] || null;

  useEffect(() => {
    const storage = getStorage();
    if (!storage || !recipe?.id) return;
    // Do not extend the TTL or silently accept a changed recipe by simply opening the page.
    if (showResume && initial?.session === session) return;
    try {
      // A finished or untouched session should not linger and make the next
      // visit look like a resume or inflate the elapsed cooking time.
      if (!hasCookProgress(session)) {
        storage.removeItem(key);
        return;
      }
      storage.setItem(
        key,
        JSON.stringify({
          version: SESSION_VERSION,
          recipeId: recipe.id,
          recipeUpdatedAt: recipe.updatedAt,
          ...session,
          updatedAt: Date.now(),
        }),
      );
    } catch {
      setStorageFailed(true);
    }
  }, [key, recipe?.id, recipe.updatedAt, session, initial, showResume]);

  const dispatch = useCallback((action, meta, approval) => {
    const now = Date.now();
    setState((current) => applyCommand(current, steps, action, now, meta, recipe.ingredients, approval));
  }, [steps, recipe.ingredients]);

  const completeTimer = useCallback(() => dispatch({ type: 'EXPIRE' }), [dispatch]);
  const toggleMuted = useCallback(() => {
    setState((current) => ({ ...current, session: { ...current.session, muted: !current.session.muted } }));
  }, []);

  const dismissResume = useCallback(() => setShowResume(false), []);

  const restart = useCallback(() => {
    const storage = getStorage();
    if (storage && recipe?.id) {
      try {
        storage.removeItem(key);
      } catch {
        // Ignore storage failures.
      }
    }
    const sessionId = globalThis.crypto?.randomUUID?.();
    setState((current) => ({ sessionId, revision: 0, session: { ...createFreshSession(Date.now(), current.session.muted), servings, omittedIngredientIds: [] } }));
    setShowResume(false);
  }, [key, recipe?.id, servings]);

  return {
    steps,
    servings: session.servings,
    hasProgress: hasCookProgress(session),
    omittedIngredientIds: session.omittedIngredientIds,
    storageFailed,
    changed: initial?.changed,
    legacy: initial?.legacy,
    currentStep,
    stepIndex: session.stepIndex,
    completedSteps: session.completedSteps,
    timer: session.timer,
    muted: session.muted,
    startedAt: session.startedAt,
    finishedAt: session.finishedAt,
    showResume,
    sessionId: state.sessionId,
    revision: state.revision,
    lastTurnId: state.lastTurnId,
    dispatch,
    goNext: () => dispatch({ type: 'NEXT_STEP' }),
    finish: () => dispatch({ type: 'FINISH' }),
    goPrev: () => dispatch({ type: 'PREV_STEP' }),
    startTimer: (durationSeconds) => {
      unlockChime();
      dispatch({ type: 'START_TIMER', durationSeconds });
    },
    pause: () => dispatch({ type: 'PAUSE_TIMER' }),
    resume: () => dispatch({ type: 'RESUME_TIMER' }),
    addOneMinute: () => dispatch({ type: 'ADD_MINUTE' }),
    reset: () => dispatch({ type: 'RESET' }),
    completeTimer,
    dismissTimer: () => dispatch({ type: 'DISMISS' }),
    toggleMuted,
    dismissResume,
    restart,
  };
}
