import { env } from '../config/env.js';
import { openAIEnabled } from './cookingOpenAI.js';

const dayMs = 86400000;

// Single-process trial. Never use this in-memory counter to authorize paid calls.
export function createBudget({ perSession, perDay }) {
  let day;
  let total = 0;
  const sessions = new Map();
  return (sessionId, now = Date.now()) => {
    const today = Math.floor(now / dayMs);
    if (day !== today) {
      sessions.clear();
      total = 0;
      day = today;
    }
    const key = sessionId.toLowerCase();
    const count = sessions.get(key) ?? 0;
    if (count >= perSession || total >= perDay) {
      throw Object.assign(new Error('Cooking limit reached'), {
        statusCode: 429, code: 'RATE_LIMITED',
        details: { retryAfterSeconds: Math.ceil(((today + 1) * dayMs - now) / 1000) },
      });
    }
    sessions.set(key, count + 1);
    total += 1;
    if (total === Math.ceil(perDay * 0.8)) console.warn('Cooking assistant reached 80% of daily turn limit');
  };
}

export const consumeTurn = createBudget({ perSession: env.cookingSessionLimit, perDay: env.cookingDailyLimit });

function category(turn, action) {
  const type = action?.type;
  if (type?.endsWith('_STEP')) return 'step';
  if (type?.endsWith('_INGREDIENT')) return 'ingredient';
  if (type) return 'timer';
  const text = turn?.utterance || '';
  if (/đừng|chưa xong|không chuyển|do not/i.test(text)) return 'negation';
  if (/bao nhiêu|mấy |how much|how many/i.test(text)) return 'quantity';
  if (/đọc lại|nhắc lại|bước|step|repeat/i.test(text)) return 'step';
  if (/hẹn|phút|đồng hồ|timer/i.test(text)) return 'timer';
  return 'other';
}

export function recordTurn(channel, source, elapsed, turn, action) {
  if (!env.cookingMetrics) return;
  console.info(JSON.stringify({
    event: 'assistant_turn', timestamp: Date.now(), rules: 'local-1', category: category(turn, action),
    channel: channel === 'voice' ? 'voice' : 'text',
    result: ['command', 'recipe', 'suggestion', 'clarification'].includes(source) ? source : 'error',
    durationMs: Math.max(0, Math.round(elapsed)),
  }));
}

export function recordEvent(event) {
  if (env.cookingMetrics) console.info(JSON.stringify({
    ...event, ...(event.event === 'cook_end' && openAIEnabled() && { cost: null }),
    timestamp: Date.now(), rules: 'local-1',
  }));
}
