function ingredientKey(name) {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');
}

export function getPantryMealMatch(recipes) {
  const missing = new Map();
  let matchedCount = 0;
  for (const { pantryMatch } of recipes) {
    matchedCount += pantryMatch.matchedCount;
    for (const name of pantryMatch.missing) {
      const key = ingredientKey(name);
      if (!missing.has(key)) missing.set(key, name);
    }
  }
  return { missing: [...missing.values()], matchedCount };
}

export function matchesPantryMealFilter(match, maxMissing) {
  return match.matchedCount > 0 && (maxMissing === undefined || match.missing.length <= maxMissing);
}
