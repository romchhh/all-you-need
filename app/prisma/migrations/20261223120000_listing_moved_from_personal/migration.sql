-- AlterTable
ALTER TABLE "Listing" ADD COLUMN IF NOT EXISTS "movedFromPersonal" BOOLEAN NOT NULL DEFAULT false;
