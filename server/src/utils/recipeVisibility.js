export const publicRecipeWhere = {
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  deletedAt: null,
  hiddenAt: null,
  author: { status: 'ACTIVE', deletedAt: null },
};

export function redactRecipeModeration(recipe) {
  const publicRecipe = { ...recipe };
  delete publicRecipe.reviewNote;
  delete publicRecipe.hiddenReason;
  return publicRecipe;
}
