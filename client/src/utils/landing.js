// Pure helpers for the /gioi-thieu landing page. Kept free of DOM and React so
// they can be covered by node --test.

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

// Progress (0..1) of a tall sticky section as it scrolls past the viewport.
// 0 when its top reaches the top of the viewport, 1 when its bottom reaches
// the bottom of the viewport.
export function stickyProgress(sectionTop, sectionHeight, viewportHeight) {
  const travel = sectionHeight - viewportHeight;
  if (!(travel > 0)) return sectionTop <= 0 ? 1 : 0;
  return clamp01(-sectionTop / travel);
}

// Which of `count` steps is active for a given progress value.
export function activeStepIndex(progress, count) {
  if (!Number.isInteger(count) || count <= 0) return 0;
  return Math.min(count - 1, Math.floor(clamp01(progress) * count));
}

// Time left until a challenge ends, or null when the date is invalid or past.
export function timeLeft(endsAt, now = Date.now()) {
  const end = endsAt instanceof Date ? endsAt.getTime() : Date.parse(endsAt);
  if (!Number.isFinite(end)) return null;
  const ms = end - now;
  if (ms <= 0) return null;
  const totalMinutes = Math.floor(ms / 60000);
  return {
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
  };
}

// Human label for a `timeLeft` result. Keeps sub-day challenges readable
// instead of showing "0 days 0 hours".
export function timeLeftLabel(remaining) {
  if (!remaining || !Number.isFinite(remaining.days)) return '';
  if (remaining.days > 0) return `${remaining.days} ngày ${remaining.hours} giờ còn lại`;
  if (remaining.hours > 0) return `${remaining.hours} giờ ${remaining.minutes} phút còn lại`;
  if (remaining.minutes > 0) return `${remaining.minutes} phút còn lại`;
  return 'Dưới 1 phút còn lại';
}

// Up to `limit` unique recipes that have a cover image, for the hero stack.
export function pickHeroRecipes(recipes, limit = 4) {
  if (!Array.isArray(recipes)) return [];
  const seen = new Set();
  const picked = [];
  for (const recipe of recipes) {
    if (picked.length >= limit) break;
    if (!recipe?.coverImage?.secureUrl || seen.has(recipe.id)) continue;
    seen.add(recipe.id);
    picked.push(recipe);
  }
  return picked;
}
