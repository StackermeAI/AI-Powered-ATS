CREATE TYPE "ActivityLogType" AS ENUM ('CANDIDATE_ADDED', 'APPLICATION_STAGE_CHANGED', 'NOTE_ADDED');
CREATE TYPE "ActivityLogVisibility" AS ENUM ('RECRUITER_VISIBLE');

CREATE TABLE "ActivityLog" (
  "id" TEXT NOT NULL,
  "type" "ActivityLogType" NOT NULL,
  "visibility" "ActivityLogVisibility" NOT NULL DEFAULT 'RECRUITER_VISIBLE',
  "actorId" TEXT,
  "candidateId" TEXT,
  "applicationId" TEXT,
  "metadata" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ActivityLog_candidateId_createdAt_idx" ON "ActivityLog"("candidateId", "createdAt");
CREATE INDEX "ActivityLog_applicationId_createdAt_idx" ON "ActivityLog"("applicationId", "createdAt");
CREATE INDEX "ActivityLog_actorId_createdAt_idx" ON "ActivityLog"("actorId", "createdAt");

ALTER TABLE "ActivityLog"
ADD CONSTRAINT "ActivityLog_actorId_fkey"
FOREIGN KEY ("actorId") REFERENCES "User"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

ALTER TABLE "ActivityLog"
ADD CONSTRAINT "ActivityLog_candidateId_fkey"
FOREIGN KEY ("candidateId") REFERENCES "Candidate"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

ALTER TABLE "ActivityLog"
ADD CONSTRAINT "ActivityLog_applicationId_fkey"
FOREIGN KEY ("applicationId") REFERENCES "Application"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;
