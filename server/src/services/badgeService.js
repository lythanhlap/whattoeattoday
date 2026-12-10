import { prisma } from '../lib/prisma.js';
import { evaluateBadges, longestWeeklyStreak } from '../utils/badges.js';

const FIVE_STAR_MIN_AVERAGE = 4.5;
const FIVE_STAR_MIN_RATINGS = 3;

const publicRecipeWhere = {
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  deletedAt: null,
  hiddenAt: null,
  author: { status: 'ACTIVE', deletedAt: null },
};

function notFound() {
  const error = new Error('User not found');
  error.code = 'USER_NOT_FOUND';
  error.statusCode = 404;
  return error;
}

// Every metric counts only content other visitors can see, so badges never
// reveal private, hidden or deleted activity.
export async function getUserBadges(username) {
  const user = await prisma.user.findFirst({
    where: { username, status: 'ACTIVE', deletedAt: null },
    select: { id: true },
  });
  if (!user) throw notFound();
  const userId = user.id;
  const visibleCooksnapWhere = { authorId: userId, status: 'ACTIVE', deletedAt: null, recipe: publicRecipeWhere };

  const [publicRecipes, cooksnaps, cooksnapDates, challenges, ratingsGiven, topRatedRecipes, saves, followers] = await Promise.all([
    prisma.recipe.count({ where: { authorId: userId, ...publicRecipeWhere } }),
    prisma.cooksnap.count({ where: visibleCooksnapWhere }),
    prisma.cooksnap.findMany({ where: visibleCooksnapWhere, select: { createdAt: true } }),
    prisma.challengeEntry.findMany({
      where: { submittedById: userId, removedAt: null, recipe: publicRecipeWhere },
      distinct: ['challengeId'],
      select: { challengeId: true },
    }),
    prisma.recipeRating.count({ where: { userId, recipe: publicRecipeWhere } }),
    prisma.recipe.count({
      where: {
        authorId: userId,
        ...publicRecipeWhere,
        ratingCount: { gte: FIVE_STAR_MIN_RATINGS },
        ratingAverage: { gte: FIVE_STAR_MIN_AVERAGE },
      },
    }),
    prisma.recipe.aggregate({ where: { authorId: userId, ...publicRecipeWhere }, _sum: { saveCount: true } }),
    prisma.follow.count({ where: { followingId: userId, follower: { status: 'ACTIVE', deletedAt: null } } }),
  ]);

  return evaluateBadges({
    publicRecipes,
    cooksnaps,
    longestCooksnapStreakWeeks: longestWeeklyStreak(cooksnapDates.map((cooksnap) => cooksnap.createdAt)),
    challengesJoined: challenges.length,
    ratingsGiven,
    topRatedRecipes,
    totalSaves: saves._sum.saveCount ?? 0,
    followers,
  });
}
