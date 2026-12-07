export function validateRatingInput(body) {
  const stars = body?.stars;
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    const error = new Error('Invalid rating');
    error.statusCode = 422;
    error.code = 'VALIDATION_ERROR';
    error.details = { stars: 'Stars must be an integer from 1 to 5' };
    throw error;
  }
  return { stars };
}
