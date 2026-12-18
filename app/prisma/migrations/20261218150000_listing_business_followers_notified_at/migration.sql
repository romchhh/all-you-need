-- Once-only claim for business-follower Telegram notify on new listings
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "businessFollowersNotifiedAt" TIMESTAMP;
