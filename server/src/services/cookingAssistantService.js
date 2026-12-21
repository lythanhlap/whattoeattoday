import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { invalidTurn } from '../validators/cookingAssistantValidator.js';
import { consumeTurn } from './cookingOperations.js';
import { decide } from './cookingDecision.js';
import { answerCookingQuestion } from './cookingOpenAI.js';
import { validDecision } from '../../../shared/cookingDecision.mjs';

export async function publicCookingRecipe(turn) {
  const recipe = await prisma.recipe.findFirst({
    where: {
      slug: turn.recipeSlug, status: 'PUBLISHED', visibility: 'PUBLIC', deletedAt: null, hiddenAt: null,
      author: { status: 'ACTIVE', deletedAt: null }, steps: { some: {} },
    },
    select: {
      title: true, updatedAt: true, servings: true,
      steps: { orderBy: { stepNumber: 'asc' }, select: { stepNumber: true, instruction: true, durationMinutes: true } },
      ingredients: { select: { id: true, displayName: true, quantity: true, unit: true } },
    },
  });
  if (!recipe) throw Object.assign(new Error('Recipe not found'), { code: 'RECIPE_NOT_FOUND', statusCode: 404 });
  if (Date.parse(turn.recipeUpdatedAt) !== recipe.updatedAt.getTime()) {
    throw Object.assign(new Error('Recipe changed'), { code: 'RECIPE_CHANGED', statusCode: 409 });
  }
  const hasStep = number => recipe.steps.some(step => step.stepNumber === number);
  if (!hasStep(turn.stepNumber) || (turn.timer && !hasStep(turn.timer.stepNumber))
    || turn.omittedIngredientIds.some(id => !recipe.ingredients.some(item => item.id === id))) throw invalidTurn();
  return recipe;
}

export async function cookingTurn(turn) {
  const recipe = await publicCookingRecipe(turn);
  consumeTurn(turn.sessionId);
  const decision = await decide(turn, recipe, answerCookingQuestion);
  if (!validDecision(decision, recipe.ingredients)) throw new Error('Invalid cooking decision');
  if (decision.action && !env.cookingCommands) {
    return { source: 'clarification', action: null, reply: turn.locale === 'vi'
      ? 'Lệnh trợ lý đang tắt. Bạn hãy dùng các nút nấu.' : 'Commands are off. Use the cooking controls.' };
  }
  return decision;
}
