const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_DIETS = new Set(['mon-chay', 'thuan-chay', 'eat-clean', 'khong-gluten', 'khong-sua']);
export const MAX_PANTRY_ITEMS = 15;
const MAX_EXCLUDE = 30;

function validationError(message, details) {
  const error = new Error(message);
  error.statusCode = 422;
  error.code = 'VALIDATION_ERROR';
  error.details = details;
  return error;
}

// Accepts `items=a,b` or repeated `items=a&items=b`.
function listParam(value) {
  if (value === undefined || value === '') return [];
  const raw = Array.isArray(value) ? value : [value];
  return raw.flatMap((entry) => String(entry).split(','));
}

function optionalInteger(value, { min, max }) {
  if (value === undefined || value === '') return { value: undefined };
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) return { error: true };
  return { value: number };
}

export function validatePantryQuery(query) {
  const errors = {};
  const seen = new Set();
  const items = [];
  for (const entry of listParam(query.items)) {
    const item = entry.replace(/\s+/g, ' ').trim();
    if (!item) continue;
    const key = item.toLocaleLowerCase('vi');
    if (seen.has(key)) continue;
    seen.add(key);
    if (item.length < 2 || item.length > 50) errors.items = 'Each ingredient must be 2 to 50 characters';
    items.push(item);
  }
  if (!items.length) errors.items = 'Add at least one ingredient';
  else if (items.length > MAX_PANTRY_ITEMS) errors.items = `At most ${MAX_PANTRY_ITEMS} ingredients are allowed`;

  const page = optionalInteger(query.page, { min: 1, max: 1000 });
  const limit = optionalInteger(query.limit, { min: 1, max: 24 });
  const maxMissing = optionalInteger(query.maxMissing, { min: 0, max: 50 });
  if (page.error) errors.page = 'Page must be a positive integer';
  if (limit.error) errors.limit = 'Limit must be between 1 and 24';
  if (maxMissing.error) errors.maxMissing = 'Max missing must be between 0 and 50';
  if (query.staples !== undefined && !['true', 'false'].includes(query.staples)) errors.staples = 'Staples must be true or false';

  if (Object.keys(errors).length) throw validationError('Invalid pantry query', errors);
  return {
    items,
    includeStaples: query.staples !== 'false',
    maxMissing: maxMissing.value,
    page: page.value ?? 1,
    limit: limit.value ?? 12,
  };
}

export function validateRandomRecipeQuery(query) {
  const errors = {};
  const maxTime = optionalInteger(query.maxTime, { min: 1, max: 1440 });
  if (maxTime.error) errors.maxTime = 'Max time must be between 1 and 1440 minutes';

  const categoryId = query.categoryId === undefined || query.categoryId === '' ? undefined : String(query.categoryId);
  if (categoryId && !UUID_PATTERN.test(categoryId)) errors.categoryId = 'Category id is invalid';

  const diet = query.diet === undefined || query.diet === '' ? undefined : String(query.diet);
  if (diet && !ALLOWED_DIETS.has(diet)) errors.diet = 'Diet filter is invalid';

  const exclude = [...new Set(listParam(query.exclude).map((id) => id.trim()).filter(Boolean))];
  if (exclude.length > MAX_EXCLUDE) errors.exclude = `At most ${MAX_EXCLUDE} excluded recipes are allowed`;
  else if (exclude.some((id) => !UUID_PATTERN.test(id))) errors.exclude = 'Excluded recipe ids are invalid';

  if (Object.keys(errors).length) throw validationError('Invalid random recipe query', errors);
  return { maxTime: maxTime.value, categoryId, diet, exclude };
}
