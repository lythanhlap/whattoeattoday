-- AlterTable
ALTER TABLE "recipes" ADD COLUMN     "ratingAverage" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "ratingCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "recipe_ratings" (
    "userId" UUID NOT NULL,
    "recipeId" UUID NOT NULL,
    "stars" SMALLINT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recipe_ratings_pkey" PRIMARY KEY ("userId","recipeId")
);

-- CreateIndex
CREATE INDEX "recipe_ratings_recipeId_idx" ON "recipe_ratings"("recipeId");

-- AddForeignKey
ALTER TABLE "recipe_ratings" ADD CONSTRAINT "recipe_ratings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recipe_ratings" ADD CONSTRAINT "recipe_ratings_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "recipes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Stars must stay within the 1-5 scale even if a client bypasses validation.
ALTER TABLE "recipe_ratings" ADD CONSTRAINT "recipe_ratings_stars_check" CHECK ("stars" BETWEEN 1 AND 5);
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_rating_count_check" CHECK ("ratingCount" >= 0);
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_rating_average_check" CHECK ("ratingAverage" BETWEEN 0 AND 5);
