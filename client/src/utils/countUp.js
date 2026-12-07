// Pure helpers behind the landing-page number animation, kept free of the DOM
// so they can be unit tested.

export function easeOutCubic(progress) {
  const clamped = Math.min(Math.max(progress, 0), 1);
  return 1 - (1 - clamped) ** 3;
}

// Value to show `elapsedMs` into a count-up towards `target`. Non-numeric
// targets (for example the "—" placeholder while data loads) pass through.
export function countUpValue(target, elapsedMs, durationMs) {
  if (typeof target !== 'number' || !Number.isFinite(target)) return target;
  if (!(durationMs > 0) || elapsedMs >= durationMs) return target;
  if (elapsedMs <= 0) return 0;
  return Math.round(target * easeOutCubic(elapsedMs / durationMs));
}
