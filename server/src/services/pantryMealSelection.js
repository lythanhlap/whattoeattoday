import { getPantryMealMatch, matchesPantryMealFilter } from '../../../shared/pantryMealMatch.mjs';

export const pantryMealCatalog = {
  main: [
    'thit-kho-trung', 'ca-kho-to', 'ga-kho-gung', 'suon-xao-chua-ngot',
    'thit-rang-chay-canh', 'tom-rim', 'ca-hap-xi-dau', 'dau-phu-sot-ca-chua', 'dau-hu-kho-nam',
  ],
  vegetable: ['rau-muong-xao-toi', 'cai-thia-xao-nam', 'nom-hoa-chuoi', 'nom-du-du'],
  soup: ['canh-chua-ca-loc', 'canh-chua-chay', 'canh-bi-dao-nam'],
};

function rankedMeals(roleSets, options, maxMissing) {
  const meals = roleSets.flatMap((roles) => {
    const combinations = roles.reduce(
      (current, role) => current.flatMap((slots) => options[role].map((recipe) => ({ ...slots, [role]: recipe }))),
      [{}],
    );
    return combinations.flatMap((slots) => {
      const match = getPantryMealMatch(Object.values(slots));
      return matchesPantryMealFilter(match, maxMissing) ? [{ slots, match }] : [];
    });
  });
  return meals.sort((a, b) => a.match.missing.length - b.match.missing.length || b.match.matchedCount - a.match.matchedCount);
}

export function selectPantryMeals(options, maxMissing) {
  const fullMeals = rankedMeals([['main', 'vegetable', 'soup']], options, maxMissing);
  const candidates = fullMeals.length ? fullMeals : rankedMeals([['main', 'vegetable'], ['main', 'soup']], options, maxMissing);
  const selected = [];
  const mainIds = new Set();
  for (const { slots } of candidates) {
    if (mainIds.has(slots.main.id)) continue;
    mainIds.add(slots.main.id);
    selected.push(Object.fromEntries(Object.entries(slots).map(([role, recipe]) => [role, recipe.id])));
    if (selected.length === 3) break;
  }
  return selected;
}
