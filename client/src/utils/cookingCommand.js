import { validAction } from '../../../shared/cookingDecision.mjs';
import { addMinutes, createTimer, pauseTimer, resetTimer, resumeTimer, settleTimer } from './cookTimer.js';

const timerUpdates = new Map([
  ['PAUSE_TIMER', pauseTimer],
  ['RESUME_TIMER', resumeTimer],
  ['ADD_MINUTE', (timer, now) => addMinutes(timer, 1, now)],
  ['RESET', resetTimer],
  ['EXPIRE', settleTimer],
  ['DISMISS', () => null],
]);

// Only local controls can finish, reset or dismiss. A revision can accept one change.
export function applyCommand(state, steps, action, now, meta = null, ingredients = [], approval = null) {
  const { session, revision, sessionId } = state;
  const step = steps[session.stepIndex];
  if (!step || session.finishedAt || !action) return state;
  const { type } = action;
  if (meta && (meta.sessionId !== sessionId || meta.revision !== revision
    || !meta.turnId || meta.turnId === state.lastTurnId
    || !validAction(action, ingredients))) return state;

  const approved = approval && approval.action === action && approval.meta === meta
    && approval.timerId === session.timer?.id && approval.stepNumber === step.stepNumber
    && now < approval.expiresAt;
  let change;
  if (type === 'SET_SERVINGS') {
    if (!Number.isInteger(action.value) || action.value < 1 || action.value > 2147483647) return state;
    change = { servings: action.value, servingsChanged: true };
  } else if (type === 'OMIT_INGREDIENT' || type === 'RESTORE_INGREDIENT') {
    const ids = session.omittedIngredientIds ?? [];
    const omit = type === 'OMIT_INGREDIENT';
    if (!meta || !approved || ids.includes(action.ingredientId) === omit || (omit && ids.length >= 20)) return state;
    change = { omittedIngredientIds: omit ? [...ids, action.ingredientId] : ids.filter(id => id !== action.ingredientId) };
  } else if (type === 'NEXT_STEP' || type === 'FINISH') {
    const last = session.stepIndex === steps.length - 1;
    if (last !== (type === 'FINISH')) return state;
    const completedSteps = [...new Set([...session.completedSteps, step.stepNumber])];
    change = last ? { completedSteps, finishedAt: now, timer: null }
      : { completedSteps, stepIndex: session.stepIndex + 1 };
  } else if (type === 'PREV_STEP') {
    if (!session.stepIndex) return state;
    change = { stepIndex: session.stepIndex - 1 };
  } else if (type === 'START_TIMER') {
    if (session.timer && session.timer.status !== 'done' && !approved) return state;
    if (approved && session.timer?.status === 'running' && now >= session.timer.targetAt) return state;
    const durationSeconds = meta ? action.minutes * 60 : action.durationSeconds;
    if (!Number.isInteger(durationSeconds) || durationSeconds < 1) return state;
    const stepNumber = step.stepNumber ?? session.stepIndex + 1;
    change = { timer: createTimer({ durationSeconds, now, stepNumber, label: `Bước ${stepNumber}`,
      id: `timer-${now}-${revision}` }) };
  } else {
    const update = timerUpdates.get(type);
    if (!update || !session.timer) return state;
    if (meta && type === 'PAUSE_TIMER' && session.timer.targetAt <= now) return state;
    const timer = update(session.timer, now);
    if (timer === session.timer) return state;
    change = { timer };
  }
  return { sessionId, revision: revision + 1, lastTurnId: meta?.turnId ?? null,
    session: { ...session, ...change } };
}
