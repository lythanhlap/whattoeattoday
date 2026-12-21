CREATE TABLE "CookingProviderUsage" (
  "day" DATE NOT NULL PRIMARY KEY,
  "calls" INTEGER NOT NULL CHECK ("calls" >= 0)
);
