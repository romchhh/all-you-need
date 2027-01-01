ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "moderationStatus" TEXT NOT NULL DEFAULT 'approved';
ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "rejectionReason" TEXT;
ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "submittedAt" TIMESTAMP(3);
ALTER TABLE "BusinessProfile" ADD COLUMN IF NOT EXISTS "moderatedAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "BusinessProfile_moderationStatus_idx" ON "BusinessProfile"("moderationStatus");
