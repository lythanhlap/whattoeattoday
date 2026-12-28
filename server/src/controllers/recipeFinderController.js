import { findPantryMeals, findRecipesByPantry, pickRandomRecipe } from '../services/recipeFinderService.js';
import { validatePantryQuery, validateRandomRecipeQuery } from '../validators/recipeFinderValidator.js';

export async function pantryRecipesController(request, response, next) {
  try {
    const result = await findRecipesByPantry(validatePantryQuery(request.query));
    response.status(200).json({ data: result.items, meta: result.meta, error: null });
  } catch (error) { next(error); }
}

export async function randomRecipeController(request, response, next) {
  try {
    const { recipe, candidates } = await pickRandomRecipe(validateRandomRecipeQuery(request.query));
    response.set('Cache-Control', 'no-store');
    response.status(200).json({ data: { recipe }, meta: { candidates }, error: null });
  } catch (error) { next(error); }
}

export async function pantryMealsController(request, response, next) {
  try {
    const { items, staples, maxMissing } = request.query;
    const result = await findPantryMeals(validatePantryQuery({ items, staples, maxMissing }));
    response.set('Cache-Control', 'no-store');
    response.status(200).json({ data: result, meta: {}, error: null });
  } catch (error) { next(error); }
}
