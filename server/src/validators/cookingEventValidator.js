import { invalidTurn } from './cookingAssistantValidator.js';

const actions = ['NEXT_STEP', 'PREV_STEP', 'START_TIMER', 'ADD_MINUTE', 'PAUSE_TIMER', 'RESUME_TIMER',
  'OMIT_INGREDIENT', 'RESTORE_INGREDIENT', 'unknown'];
const fallback = ['unavailable', 'unclear', 'silent', 'denied', 'unsupported', 'service', 'timeout', 'no_speech'];
const reasons = {
  applied: ['confirmed'], cancelled: ['declined', 'interrupted'], expired: ['deadline'],
  rejected: ['duplicate', 'stale', 'invalid', 'state', 'limit', 'network', 'timeout', 'unavailable'],
};

export function validateEvent(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalidTurn();
  const { event, result, steps, durationMs, turns } = body;
  const size = Object.keys(body).length;
  if (event === 'action_result' && size === 2 && ['applied', 'cancelled', 'expired', 'rejected'].includes(result)) {
    return { event, result };
  }
  if (event === 'action_result' && size === 4 && typeof result === 'string'
    && Object.hasOwn(reasons, result) && reasons[result].includes(body.reason) && actions.includes(body.action)) {
    return { event, result, reason: body.reason, action: body.action };
  }
  if (event === 'turn_latency' && size === 5 && ['display', 'speech'].includes(result)
    && ['text', 'voice'].includes(body.channel) && ['wifi', 'cellular', 'ethernet', 'unknown'].includes(body.network)
    && (result !== 'speech' || body.channel === 'voice')
    && (Number.isInteger(durationMs) && durationMs >= 0 && durationMs <= 120000
      || (result === 'speech' && durationMs === null))) {
    return { event, result, channel: body.channel, network: body.network, durationMs };
  }
  if (event === 'voice_fallback' && size === 2 && fallback.includes(result)) {
    return { event, result };
  }
  if (event === 'cook_end' && size === 5 && ['finished', 'exit'].includes(result)
    && [steps, durationMs, turns].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 2147483647)) {
    return { event, result, steps, durationMs, turns, cost: 0 };
  }
  throw invalidTurn();
}
