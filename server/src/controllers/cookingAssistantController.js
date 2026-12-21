import { openAIEnabled } from '../services/cookingOpenAI.js';
import { recordEvent, recordTurn } from '../services/cookingOperations.js';
import { validateEvent } from '../validators/cookingEventValidator.js';
import { env } from '../config/env.js';
import { cookingTurn } from '../services/cookingAssistantService.js';
import { validateTurn, invalidTurn, validateRealtime } from '../validators/cookingAssistantValidator.js';
import { connectRealtime, realtimeEnabled } from '../services/cookingRealtime.js';

export async function turnController(request, response, next) {
  const started = Date.now();
  let turn;
  try {
    if (Object.keys(request.query).length) throw invalidTurn();
    turn = validateTurn(request.body);
    const { sessionId, turnId, revision } = turn;
    const data = await cookingTurn(turn);
    recordTurn(turn.channel, data.source, Date.now() - started, turn, data.action);
    response.json({ data, meta: { sessionId, turnId, revision }, error: null });
  } catch (error) {
    if (turn) recordTurn(turn.channel, 'error', Date.now() - started, turn);
    return handleTurnError(error, response, next);
  }
}

export function handleTurnError(error, response, next) {
  if (error?.code === 'INVALID_TURN') return next(invalidTurn());
  if (error?.code === 'RECIPE_CHANGED' || error?.code === 'RECIPE_NOT_FOUND') {
    const changed = error.code === 'RECIPE_CHANGED';
    return next(Object.assign(new Error(changed ? 'Recipe changed' : 'Recipe not found'), {
      code: error.code, statusCode: changed ? 409 : 404,
    }));
  }
  if (error?.code === 'RATE_LIMITED') {
    const seconds = error.details?.retryAfterSeconds;
    return next(Object.assign(new Error('Cooking limit reached'), {
      statusCode: 429, code: 'RATE_LIMITED',
      details: { retryAfterSeconds: Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 60 },
    }));
  }
  // Do not forward raw database errors or request URLs to the global logger.
  response.status(500).json({ data: null, meta: {}, error: { code: 'INTERNAL_SERVER_ERROR', message: 'Assistant unavailable' } });
}

export function capabilitiesController(_request, response) {
  response.set('Cache-Control', 'no-store').json({ data: { voice: env.cookingVoice, metrics: env.cookingMetrics,
    ...(realtimeEnabled() && { realtime: true }),
    ...(openAIEnabled() && { openAI: true }) }, meta: {}, error: null });
}

export async function realtimeController(request, response, next) {
  response.set('Cache-Control', 'no-store');
  if (!realtimeEnabled()) return response.sendStatus(404);
  try {
    if (Object.keys(request.query).length) throw invalidTurn();
    const offer = validateRealtime(request.body);
    const sdp = await connectRealtime(offer);
    response.json({ data: { sdp }, meta: {}, error: null });
  } catch (error) {
    return handleTurnError(error, response, next);
  }
}

export function eventController(request, response, next) {
  try {
    if (Object.keys(request.query).length) throw invalidTurn();
    const event = validateEvent(request.body);
    if (env.cookingMetrics) recordEvent(event);
    response.sendStatus(204);
  } catch (error) { next(error); }
}
