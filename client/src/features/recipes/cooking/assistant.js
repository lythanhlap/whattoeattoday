import { getRemainingMs } from '../../../utils/cookTimer.js';

export function canAssist(recipe) {
  return import.meta.env.VITE_COOKING_ASSISTANT_ENABLED === 'true'
    && globalThis.crypto?.randomUUID && recipe.status === 'PUBLISHED'
    && recipe.visibility === 'PUBLIC' && !recipe.hiddenAt && !recipe.deletedAt
    && recipe.updatedAt && recipe.steps?.length > 0;
}

export function buildTurn(session, recipe, servings, utterance, locale) {
  const { timer, sessionId, revision, currentStep } = session;
  const remainingSeconds = Math.ceil(getRemainingMs(timer) / 1000);
  return {
    sessionId, revision, turnId: crypto.randomUUID(),
    recipeSlug: recipe.slug, recipeUpdatedAt: recipe.updatedAt, stepNumber: currentStep.stepNumber,
    servings: Number.isInteger(servings) && servings > 0 ? servings : null,
    timer: timer && session.steps.some(step => step.stepNumber === timer.stepNumber) ? { stepNumber: timer.stepNumber, status: remainingSeconds ? timer.status : 'done', remainingSeconds } : null,
    utterance: utterance.trim(), locale, channel: 'text', recentTurns: [], omittedIngredientIds: session.omittedIngredientIds ?? [],
  };
}

export function matchesTurn(result, turn) {
  return result?.error === null && result.meta?.sessionId === turn.sessionId
    && result.meta.turnId === turn.turnId && result.meta.revision === turn.revision;
}

export function clearFinalSpeech(result) {
  const text = result?.[0]?.transcript?.trim();
  if (!result?.isFinal || !text || text.length > 500 || !(result[0].confidence >= 0.8)
    || (result[1] && result[1].transcript.trim() !== text)) return null;
  return text;
}

// Timing objects only live through one reply. Never serialize the recognition event.
export function beginTiming(channel, speechEnd, network = 'unknown') {
  const connection = ['wifi', 'cellular', 'ethernet'].includes(network) ? network : 'unknown';
  return { channel, network: connection, speechEnd, submitted: performance.now() };
}

export function recordLatency(timing, stage, track, now = performance.now()) {
  if (!timing || timing[stage] || (stage === 'speech' && timing.channel !== 'voice')) return;
  const start = stage === 'speech' ? timing.speechEnd : timing.submitted;
  const durationMs = Number.isFinite(start) && now >= start ? Math.round(now - start) : null;
  if (durationMs > 120000 || (stage === 'display' && durationMs === null)) return;
  timing[stage] = true;
  track('turn_latency', stage, { channel: timing.channel, network: timing.network, durationMs });
}
