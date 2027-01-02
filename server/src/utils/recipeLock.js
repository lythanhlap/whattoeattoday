import { Prisma } from '@prisma/client';

export async function lockRecipe(transaction, recipeId) {
  await transaction.$queryRaw(Prisma.sql`SELECT id FROM recipes WHERE id = ${recipeId}::uuid FOR UPDATE`);
}
