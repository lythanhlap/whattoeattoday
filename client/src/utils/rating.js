export const STAR_VALUES = [1, 2, 3, 4, 5];

export function formatStars(average) {
  const value = Number(average);
  return Number.isFinite(value) ? value.toFixed(1) : '0.0';
}

// How much of star `position` (1–5) to fill for an average, from 0 to 1.
export function starFill(average, position) {
  const value = Number(average) || 0;
  return Math.min(Math.max(value - (position - 1), 0), 1);
}

export function distributionShare(distribution, stars, count) {
  if (!count) return 0;
  return Math.round(((distribution?.[stars] || 0) / count) * 100);
}
