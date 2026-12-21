-- When newsletter consent was given, so it can lapse after 24 months as the
-- privacy policy says. Existing subscribers count from their last profile change.
ALTER TABLE "User" ADD COLUMN "newsletterSince" TIMESTAMP(3);
UPDATE "User" SET "newsletterSince" = "updatedAt" WHERE "newsletter" = true;
