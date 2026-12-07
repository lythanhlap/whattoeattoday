import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';

function serviceError(message, code, statusCode) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

// Ratings follow the same rule as bookmarks and cooksnaps: only recipes that
// are publicly listed can collect community feedback.
const rateableRecipeWhere = {
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  deletedAt: null,
  hiddenAt: null,
  author: { status: 'ACTIVE', deletedAt: null },
};

async function findRateableRecipe(client, recipeId) {
  const recipe = await client.recipe.findFirst({
    where: { id: recipeId, ...rateableRecipeWhere },
    select: { id: true, authorId: true },
  });
  if (!recipe) throw serviceError('Recipe not found', 'RECIPE_NOT_FOUND', 404);
  return recipe;
}

// Recomputes the denormalised counters from the ratings table. Callers hold a
// row lock on the recipe so concurrent writes cannot interleave.
async function refreshRecipeRating(transaction, recipeId) {
  await transaction.$executeRaw(Prisma.sql`
    UPDATE recipes r
    SET "ratingCount" = s.count, "ratingAverage" = s.average
    FROM (
      SELECT COUNT(*)::int AS count, COALESCE(ROUND(AVG(stars)::numeric, 2), 0)::float8 AS average
      FROM recipe_ratings
      WHERE "recipeId" = ${recipeId}::uuid
    ) s
    WHERE r.id = ${recipeId}::uuid
  `);
}

async function lockRecipe(transaction, recipeId) {
  await transaction.$queryRaw(Prisma.sql`SELECT id FROM recipes WHERE id = ${recipeId}::uuid FOR UPDATE`);
}

export async function getRatingSummary(recipeId, viewerId, client = prisma) {
  await findRateableRecipe(client, recipeId);
  const [recipe, groups, mine] = await Promise.all([
    client.recipe.findUnique({ where: { id: recipeId }, select: { ratingCount: true, ratingAverage: true } }),
    client.recipeRating.groupBy({ by: ['stars'], where: { recipeId }, _count: { _all: true } }),
    viewerId ? client.recipeRating.findUnique({ where: { userId_recipeId: { userId: viewerId, recipeId } }, select: { stars: true } }) : null,
  ]);
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  groups.forEach((group) => { distribution[group.stars] = group._count._all; });
  return {
    recipeId,
    average: recipe.ratingAverage,
    count: recipe.ratingCount,
    distribution,
    myStars: mine?.stars ?? null,
  };
}

export async function rateRecipe(userId, recipeId, stars) {
  return prisma.$transaction(async (transaction) => {
    const recipe = await findRateableRecipe(transaction, recipeId);
    if (recipe.authorId === userId) throw serviceError('You cannot rate your own recipe', 'CANNOT_RATE_OWN_RECIPE', 403);
    await lockRecipe(transaction, recipeId);
    await transaction.recipeRating.upsert({
      where: { userId_recipeId: { userId, recipeId } },
      create: { userId, recipeId, stars },
      update: { stars },
    });
    await refreshRecipeRating(transaction, recipeId);
    return getRatingSummary(recipeId, userId, transaction);
  });
}

export async function removeRating(userId, recipeId) {
  return prisma.$transaction(async (transaction) => {
    await findRateableRecipe(transaction, recipeId);
    await lockRecipe(transaction, recipeId);
    const deleted = await transaction.recipeRating.deleteMany({ where: { userId, recipeId } });
    if (!deleted.count) throw serviceError('Rating not found', 'RATING_NOT_FOUND', 404);
    await refreshRecipeRating(transaction, recipeId);
    return getRatingSummary(recipeId, userId, transaction);
  });
}
