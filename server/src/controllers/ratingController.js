import { getUserBadges } from '../services/badgeService.js';
import { getRatingSummary, rateRecipe, removeRating } from '../services/ratingService.js';
import { validateRatingInput } from '../validators/ratingValidator.js';

export async function getRatingController(request, response, next) {
  try {
    const rating = await getRatingSummary(request.params.id, request.auth?.userId);
    response.status(200).json({ data: { rating }, meta: {}, error: null });
  } catch (error) { next(error); }
}

export async function rateRecipeController(request, response, next) {
  try {
    const { stars } = validateRatingInput(request.body);
    const rating = await rateRecipe(request.auth.userId, request.params.id, stars);
    response.status(200).json({ data: { rating }, meta: {}, error: null });
  } catch (error) { next(error); }
}

export async function removeRatingController(request, response, next) {
  try {
    const rating = await removeRating(request.auth.userId, request.params.id);
    response.status(200).json({ data: { rating }, meta: {}, error: null });
  } catch (error) { next(error); }
}

export async function userBadgesController(request, response, next) {
  try {
    const result = await getUserBadges(request.params.username);
    response.status(200).json({ data: result, meta: {}, error: null });
  } catch (error) { next(error); }
}
