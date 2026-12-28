// Limits mirror the server's /recipes/pantry validator.
export const MAX_PANTRY_ITEMS = 15;
const MIN_LENGTH = 2;
const MAX_LENGTH = 50;

function clean(value) {
  return String(value).replace(/\s+/g, ' ').trim();
}

function keyOf(value) {
  return value.toLocaleLowerCase('vi');
}

// Adds comma-separated `input` to `items`, skipping blanks, duplicates (case-
// insensitive) and entries the API would reject. Returns the new list and
// what was rejected so the UI can explain it.
export function addPantryItems(items, input) {
  const next = [...items];
  const seen = new Set(items.map(keyOf));
  const rejected = { tooShort: [], tooLong: [], overLimit: [] };
  for (const raw of String(input ?? '').split(',')) {
    const item = clean(raw);
    if (!item || seen.has(keyOf(item))) continue;
    if (item.length < MIN_LENGTH) { rejected.tooShort.push(item); continue; }
    if (item.length > MAX_LENGTH) { rejected.tooLong.push(item); continue; }
    if (next.length >= MAX_PANTRY_ITEMS) { rejected.overLimit.push(item); continue; }
    seen.add(keyOf(item));
    next.push(item);
  }
  return { items: next, rejected };
}

export function parsePantryParam(value) {
  return addPantryItems([], value || '').items;
}

export function removePantryItem(items, item) {
  const key = keyOf(item);
  return items.filter((entry) => keyOf(entry) !== key);
}

export function reviewPantryPhotoItems(items, names) {
  const fields = names.map((value) => clean(value));
  const invalid = fields.map((name) => name.length < MIN_LENGTH || name.length > MAX_LENGTH || name.includes(','));
  const { items: merged, rejected } = addPantryItems(items, fields.filter((_, index) => !invalid[index]).join(','));
  return {
    items: merged,
    invalid,
    overflow: rejected.overLimit.length > 0,
    available: MAX_PANTRY_ITEMS - items.length,
    added: merged.length - items.length,
  };
}

// Share of required ingredients already on hand, 0–100.
export function pantryCoverage(match) {
  if (!match) return 0;
  const total = match.matchedCount + match.missingCount;
  if (total <= 0) return 0;
  return Math.round((match.matchedCount / total) * 100);
}
