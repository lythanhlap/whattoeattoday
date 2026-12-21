export function validAction(action, ingredients = []) {
  if (!action || typeof action !== 'object' || Array.isArray(action)) return false;
  const size = Object.keys(action).length;
  switch (action.type) {
    case 'START_TIMER':
      return size === 2 && Number.isInteger(action.minutes) && action.minutes >= 1 && action.minutes <= 180;
    case 'OMIT_INGREDIENT':
    case 'RESTORE_INGREDIENT':
      return size === 2 && typeof action.ingredientId === 'string'
        && ingredients.some(row => row.id === action.ingredientId);
    default:
      return size === 1 && ['NEXT_STEP', 'PREV_STEP', 'PAUSE_TIMER', 'RESUME_TIMER', 'ADD_MINUTE'].includes(action.type);
  }
}

export function validDecision(data, ingredients) {
  if (!data || Object.keys(data).length !== 3) return false;
  if (data.source === 'command') return data.reply === null && validAction(data.action, ingredients);
  return ['clarification', 'recipe', 'suggestion'].includes(data.source)
    && data.action === null && typeof data.reply === 'string' && data.reply.trim().length > 0 && data.reply.length <= 600;
}

// Keep notes and instructions as text. Only edit an unambiguous ingredient list.
export function stepGuidance(step, ingredients, omittedIds) {
  const omitted = ingredients.filter(row => omittedIds.includes(row.id));
  const clauses = step.instruction.split(/(?<!\d)[,;.!]\s*/u);
  return clauses.map(clause => {
    let text = clause.trim();
    for (const row of omitted) {
      const name = row.displayName.trim().toLowerCase();
      const lower = text.toLowerCase();
      if (!name || !lower.includes(name)) continue;
      const verb = lower.match(/^(rắc|thêm|cho|trộn) /u)?.[0];
      if (verb && lower.startsWith(verb + name + ' và ')) {
        text = text.slice(0, verb.length) + text.slice(verb.length + name.length + 4);
      } else if (verb && lower.endsWith(' và ' + name)) {
        text = text.slice(0, -(name.length + 4));
      } else return '';
      if (text.toLowerCase().includes(name)) return '';
    }
    return text;
  }).filter(Boolean).join(', ');
}

// Only forward fixed topic labels for follow-up questions, never free-form history.
export function followUpTopic(text) {
  if (/dị ứng|allerg/i.test(text)) return 'allergy';
  if (/^(mặn quá|quá mặn|too salty)[.!]?$/i.test(text.trim())) return 'too salty';
  return null;
}
