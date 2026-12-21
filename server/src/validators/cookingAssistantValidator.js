import { env } from '../config/env.js';

const uuid = value => typeof value === 'string' && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value);
const integer = (value, min = 1) => Number.isInteger(value) && value >= min && value <= 2147483647;
const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;

function exact(value, fields) {
  return value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === fields.length && fields.every(key => Object.hasOwn(value, key));
}

function timestamp(value) {
  return typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value)
    && Number.isFinite(Date.parse(value))
    && new Date(value.slice(0, 10)).toISOString().startsWith(value.slice(0, 10));
}

function validTimer(timer) {
  return timer === null || (exact(timer, ['stepNumber', 'status', 'remainingSeconds'])
    && integer(timer.stepNumber) && ['running', 'paused', 'done'].includes(timer.status)
    && integer(timer.remainingSeconds, 0) && (timer.status === 'done') === (timer.remainingSeconds === 0));
}

export function invalidTurn() {
  return Object.assign(new Error('Invalid cooking turn'), { statusCode: 400, code: 'INVALID_TURN' });
}

export function validateRealtime(body) {
  if (!exact(body, ['sdp', 'turn', 'consent']) || body.consent !== true ||
      typeof body.sdp !== 'string' || body.sdp.length > 32768 || !body.sdp.startsWith('v=0\r\n') ||
      !/^m=audio /m.test(body.sdp) || !/^m=application /m.test(body.sdp) ||
      /^m=(?!audio |application )/m.test(body.sdp) || body.sdp.includes('\0')) throw invalidTurn();
  const turn = validateTurn(body.turn);
  if (turn.channel !== 'voice' || turn.utterance !== 'connect' || turn.openAI !== undefined ||
      turn.recentTurns.length) throw invalidTurn();
  return { sdp: body.sdp, turn };
}

export function validateTurn(body) {
  const consent = Object.hasOwn(body ?? {}, 'openAI');
  if (consent && typeof body.openAI !== 'boolean') throw invalidTurn();
  if (!exact(body, ['sessionId', 'turnId', 'revision', 'recipeSlug', 'recipeUpdatedAt', 'stepNumber',
    'servings', 'timer', 'omittedIngredientIds', 'utterance', 'locale', 'channel', 'recentTurns',
    ...(consent ? ['openAI'] : [])])) throw invalidTurn();
  const { omittedIngredientIds: ids, recentTurns } = body;
  if (!uuid(body.sessionId) || !uuid(body.turnId) || !integer(body.revision, 0)
    || !text(body.recipeSlug, 180) || body.recipeSlug.includes('\0') || !timestamp(body.recipeUpdatedAt) || !integer(body.stepNumber)
    || !(body.servings === null || integer(body.servings)) || !validTimer(body.timer)
    || !Array.isArray(ids) || ids.length > 20 || !ids.every(uuid) || new Set(ids).size !== ids.length
    || !text(body.utterance, 500) || !['vi', 'en'].includes(body.locale) || !(body.channel === 'text' || (env.cookingVoice && body.channel === 'voice'))
    || !Array.isArray(recentTurns) || recentTurns.length > 2
    || !recentTurns.every(pair => exact(pair, ['user', 'assistant']) && text(pair.user, 500) && text(pair.assistant, 600))) {
    throw invalidTurn();
  }
  return { ...body, utterance: body.utterance.trim(), recipeSlug: body.recipeSlug.trim() };
}
