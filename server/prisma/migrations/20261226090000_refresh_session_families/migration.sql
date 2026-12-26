BEGIN;

ALTER TABLE "refresh_tokens" ADD COLUMN "sessionId" UUID;
UPDATE "refresh_tokens" SET "sessionId" = "id";
ALTER TABLE "refresh_tokens" ALTER COLUMN "sessionId" SET NOT NULL,
  ALTER COLUMN "sessionId" SET DEFAULT gen_random_uuid();

CREATE INDEX "refresh_tokens_userId_sessionId_revokedAt_idx"
  ON "refresh_tokens"("userId", "sessionId", "revokedAt");

COMMIT;
