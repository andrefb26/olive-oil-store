-- AlterTable
ALTER TABLE "User" ADD COLUMN     "emailVerifiedAt" TIMESTAMP(3),
ALTER COLUMN "passwordHash" DROP NOT NULL;

-- Accounts that existed before email confirmation keep working.
UPDATE "User" SET "emailVerifiedAt" = "createdAt";
