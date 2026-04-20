ALTER TYPE "ActivityLogType" ADD VALUE 'APPLICATION_REVIEW_UPDATED';

ALTER TABLE "Application"
ADD COLUMN "recruiterRating" INTEGER,
ADD COLUMN "recruiterEvaluationNotes" TEXT;
