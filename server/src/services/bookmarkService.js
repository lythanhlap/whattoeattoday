import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { publicRecipeWhere } from '../utils/recipeVisibility.js';

function serviceError(message, code, statusCode) {
  const error = new Error(message); error.code = code; error.statusCode = statusCode; return error;
}

const recipeSelect = {
  id: true, title: true, slug: true, description: true, coverImageId: true,
  status: true, visibility: true, hiddenAt: true, deletedAt: true,
  category: { select: { name: true, slug: true } },
  author: { select: { status: true, deletedAt: true } },
};

// Saved recipes stay saved when they go away; the UI shows them as unavailable.
export function isAvailable(recipe) {
  return recipe?.status === 'PUBLISHED'
    && recipe.visibility === 'PUBLIC'
    && !recipe.hiddenAt
    && !recipe.deletedAt
    && recipe.author?.status === 'ACTIVE'
    && !recipe.author?.deletedAt;
}

export function unavailableSavedRecipe(recipeId) {
  return { id: recipeId, available: false };
}

export async function listBookmarks(userId) {
  const rows = await prisma.bookmark.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: { recipe: { select: recipeSelect }, collection: { select: { id: true, name: true } } },
  });
  return rows.map((bookmark) => ({
    ...bookmark,
    recipe: isAvailable(bookmark.recipe) ? { ...bookmark.recipe, available: true } : unavailableSavedRecipe(bookmark.recipeId),
  }));
}

export async function addBookmark(userId, recipeId, collectionId) {
  const recipe = await prisma.recipe.findFirst({ where: { id: recipeId, ...publicRecipeWhere }, select: { id: true } });
  if (!recipe) throw serviceError('Recipe not found', 'RECIPE_NOT_FOUND', 404);
  if (collectionId) {
    const collection = await prisma.collection.findFirst({ where: { id: collectionId, ownerId: userId }, select: { id: true } });
    if (!collection) throw serviceError('Collection not found', 'COLLECTION_NOT_FOUND', 404);
  }
  try {
    return await prisma.$transaction(async (transaction) => {
      const existing = await transaction.bookmark.findUnique({ where: { userId_recipeId: { userId, recipeId } }, select: { userId: true } });
      const bookmark = await transaction.bookmark.upsert({ where: { userId_recipeId: { userId, recipeId } }, create: { userId, recipeId, collectionId: collectionId || null }, update: { collectionId: collectionId || null }, include: { recipe: { select: recipeSelect }, collection: { select: { id: true, name: true } } } });
      if (!existing) await transaction.recipe.update({ where: { id: recipeId }, data: { saveCount: { increment: 1 } } });
      return isAvailable(bookmark.recipe) ? bookmark : { ...bookmark, recipe: unavailableSavedRecipe(bookmark.recipeId) };
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') throw serviceError('Recipe or collection not found', 'REFERENCE_NOT_FOUND', 404);
    throw error;
  }
}

export async function removeBookmark(userId, recipeId) {
  await prisma.$transaction(async (transaction) => {
    const deleted = await transaction.bookmark.deleteMany({ where: { userId, recipeId } });
    if (!deleted.count) throw serviceError('Bookmark not found', 'BOOKMARK_NOT_FOUND', 404);
    await transaction.recipe.updateMany({
      where: { id: recipeId, saveCount: { gt: 0 } },
      data: { saveCount: { decrement: 1 } },
    });
  });
}
