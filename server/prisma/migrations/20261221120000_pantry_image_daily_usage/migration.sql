CREATE TABLE "pantry_image_usage" (
  "day" DATE NOT NULL,
  "calls" INTEGER NOT NULL CHECK ("calls" > 0),
  CONSTRAINT "pantry_image_usage_pkey" PRIMARY KEY ("day")
);
