-- Web + Google auth: nullable telegramId, email fields, AuthIdentity table

-- AlterTable User
ALTER TABLE "User" ALTER COLUMN "telegramId" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "emailVerifiedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "name" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");
CREATE INDEX IF NOT EXISTS "User_email_idx" ON "User"("email");

-- CreateTable AuthIdentity
CREATE TABLE IF NOT EXISTS "AuthIdentity" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "provider" TEXT NOT NULL,
    "providerUserId" TEXT NOT NULL,
    "email" TEXT,
    "rawProfile" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthIdentity_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuthIdentity_provider_providerUserId_key"
  ON "AuthIdentity"("provider", "providerUserId");
CREATE INDEX IF NOT EXISTS "AuthIdentity_userId_idx" ON "AuthIdentity"("userId");
CREATE INDEX IF NOT EXISTS "AuthIdentity_provider_idx" ON "AuthIdentity"("provider");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'AuthIdentity_userId_fkey'
  ) THEN
    ALTER TABLE "AuthIdentity"
      ADD CONSTRAINT "AuthIdentity_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Backfill telegram identities for existing users
INSERT INTO "AuthIdentity" ("userId", "provider", "providerUserId", "email", "rawProfile", "createdAt", "updatedAt")
SELECT
  u."id",
  'telegram',
  CAST(u."telegramId" AS TEXT),
  NULL,
  NULL,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "User" u
WHERE u."telegramId" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "AuthIdentity" ai
    WHERE ai."provider" = 'telegram'
      AND ai."providerUserId" = CAST(u."telegramId" AS TEXT)
  );
