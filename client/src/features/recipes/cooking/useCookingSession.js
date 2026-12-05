import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  TIMER_STATUS,
  addMinutes,
  createTimer,
  pauseTimer,
  resetTimer,
  resumeTimer,
} from '../../../utils/cookTimer.js';
import {
  SESSION_VERSION,
  cookSessionKey,
  createFreshSession,
  hasCookProgress,
  isResumable,
  normalizeSession,
} from '../../../utils/cookSession.js';
import { unlockChime } from './chime.js';

function getStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readSession(recipeId, now) {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(cookSessionKey(recipeId));
    if (!raw) return null;
    const normalized = normalizeSession(JSON.parse(raw), recipeId, now);
    if (!normalized || !isResumable(normalized)) {
      storage.removeItem(cookSessionKey(recipeId));
      return null;
    }
    return normalized;
  } catch {
    return null;
  }
}

export function useCookingSession(recipe) {
  const steps = useMemo(() => (Array.isArray(recipe?.steps) ? recipe.steps : []), [recipe?.steps]);
  const [initialSession] = useState(() => readSession(recipe?.id, Date.now()));
  const [session, setSession] = useState(() => {
    if (initialSession) {
      const safeIndex = Math.min(initialSession.stepIndex, Math.max(0, steps.length - 1));
      return { ...initialSession, stepIndex: safeIndex };
    }
    return createFreshSession(Date.now());
  });
  const [showResume, setShowResume] = useState(() => isResumable(initialSession));

  const currentStep = steps[Math.min(session.stepIndex, Math.max(0, steps.length - 1))] || null;

  useEffect(() => {
    const storage = getStorage();
    if (!storage || !recipe?.id) return;
    try {
      // A finished or untouched session should not linger and make the next
      // visit look like a resume or inflate the elapsed cooking time.
      if (!hasCookProgress(session)) {
        storage.removeItem(cookSessionKey(recipe.id));
        return;
      }
      storage.setItem(
        cookSessionKey(recipe.id),
        JSON.stringify({
          version: SESSION_VERSION,
          recipeId: recipe.id,
          ...session,
          updatedAt: Date.now(),
        }),
      );
    } catch {
      // Private browsing or a full quota: keep the session in memory only.
    }
  }, [recipe?.id, session]);

  const goNext = useCallback(() => {
    setSession((current) => {
      if (steps.length === 0) return current;
      const step = steps[Math.min(current.stepIndex, steps.length - 1)];
      const completedSteps = step
        ? [...new Set([...current.completedSteps, step.stepNumber])]
        : current.completedSteps;
      if (current.stepIndex >= steps.length - 1) {
        return {
          ...current,
          completedSteps,
          timer: null,
          finishedAt: Date.now(),
        };
      }
      return {
        ...current,
        stepIndex: current.stepIndex + 1,
        completedSteps,
        finishedAt: null,
      };
    });
  }, [steps]);

  const goPrev = useCallback(() => {
    setSession((current) => ({
      ...current,
      stepIndex: Math.max(0, current.stepIndex - 1),
    }));
  }, []);

  const startTimer = useCallback((durationSeconds, { label, stepNumber } = {}) => {
    unlockChime();
    const now = Date.now();
    setSession((current) => {
      const step = steps[Math.min(current.stepIndex, Math.max(0, steps.length - 1))];
      const resolvedStepNumber = Number.isInteger(stepNumber)
        ? stepNumber
        : (step?.stepNumber ?? current.stepIndex + 1);
      return {
        ...current,
        timer: createTimer({
          durationSeconds,
          now,
          stepNumber: resolvedStepNumber,
          label: label || `Bước ${resolvedStepNumber}`,
        }),
      };
    });
  }, [steps]);

  const updateTimer = useCallback((updater) => {
    setSession((current) => {
      if (!current.timer) return current;
      const next = updater(current.timer, Date.now());
      if (!next || next === current.timer) return current;
      return { ...current, timer: next };
    });
  }, []);

  const pause = useCallback(() => updateTimer((timer, now) => pauseTimer(timer, now)), [updateTimer]);
  const resume = useCallback(() => updateTimer((timer, now) => resumeTimer(timer, now)), [updateTimer]);
  const addOneMinute = useCallback(() => updateTimer((timer, now) => addMinutes(timer, 1, now)), [updateTimer]);
  const reset = useCallback(() => updateTimer((timer, now) => resetTimer(timer, now)), [updateTimer]);
  const completeTimer = useCallback(() => {
    updateTimer((timer) => (timer.status === TIMER_STATUS.RUNNING
      ? { ...timer, status: TIMER_STATUS.DONE, pausedRemainingMs: null }
      : timer));
  }, [updateTimer]);

  const dismissTimer = useCallback(() => {
    setSession((current) => ({ ...current, timer: null }));
  }, []);

  const toggleMuted = useCallback(() => {
    setSession((current) => ({ ...current, muted: !current.muted }));
  }, []);

  const dismissResume = useCallback(() => setShowResume(false), []);

  const restart = useCallback(() => {
    const storage = getStorage();
    if (storage && recipe?.id) {
      try {
        storage.removeItem(cookSessionKey(recipe.id));
      } catch {
        // Ignore storage failures.
      }
    }
    setSession((current) => createFreshSession(Date.now(), current.muted));
    setShowResume(false);
  }, [recipe?.id]);

  return {
    steps,
    currentStep,
    stepIndex: session.stepIndex,
    completedSteps: session.completedSteps,
    timer: session.timer,
    muted: session.muted,
    startedAt: session.startedAt,
    finishedAt: session.finishedAt,
    showResume,
    goNext,
    goPrev,
    startTimer,
    pause,
    resume,
    addOneMinute,
    reset,
    completeTimer,
    dismissTimer,
    toggleMuted,
    dismissResume,
    restart,
  };
}
