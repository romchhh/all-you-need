-- Platform origin for marketplace listings (web vs mini app vs synced from bot)
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "createdVia" TEXT NOT NULL DEFAULT 'mini_app';

CREATE INDEX IF NOT EXISTS "Listing_createdVia_idx" ON "Listing"("createdVia");
CREATE INDEX IF NOT EXISTS "Listing_createdVia_createdAt_idx" ON "Listing"("createdVia", "createdAt");

-- Existing rows stay mini_app (default). Web creates will set createdVia = 'web'.
