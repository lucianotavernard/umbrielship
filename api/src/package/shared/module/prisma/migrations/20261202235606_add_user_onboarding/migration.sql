-- CreateEnum
CREATE TYPE "onboarding_outcome" AS ENUM ('completed', 'skipped');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "onboardingEndedAt" TIMESTAMP(3),
ADD COLUMN     "onboardingOutcome" "onboarding_outcome";
