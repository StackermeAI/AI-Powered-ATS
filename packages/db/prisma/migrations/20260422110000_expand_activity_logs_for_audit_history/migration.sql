ALTER TYPE "ActivityLogType" ADD VALUE 'JOB_CREATED';
ALTER TYPE "ActivityLogType" ADD VALUE 'JOB_UPDATED';
ALTER TYPE "ActivityLogType" ADD VALUE 'JOB_STATUS_CHANGED';
ALTER TYPE "ActivityLogType" ADD VALUE 'ORGANIZATION_MEMBER_INVITED';
ALTER TYPE "ActivityLogType" ADD VALUE 'USER_UPDATED';

ALTER TYPE "ActivityLogVisibility" ADD VALUE 'ADMIN_VISIBLE';

ALTER TABLE "ActivityLog"
ADD COLUMN "organizationId" TEXT;

UPDATE "ActivityLog"
SET "organizationId" = COALESCE(
  (
    SELECT "Candidate"."organizationId"
    FROM "Candidate"
    WHERE "Candidate"."id" = "ActivityLog"."candidateId"
  ),
  (
    SELECT "Candidate"."organizationId"
    FROM "Application"
    INNER JOIN "Candidate" ON "Candidate"."id" = "Application"."candidateId"
    WHERE "Application"."id" = "ActivityLog"."applicationId"
  ),
  (
    SELECT "User"."organizationId"
    FROM "User"
    WHERE "User"."id" = "ActivityLog"."actorId"
  )
)
WHERE "organizationId" IS NULL;

ALTER TABLE "ActivityLog"
ALTER COLUMN "organizationId" SET NOT NULL;

CREATE INDEX "ActivityLog_organizationId_createdAt_idx" ON "ActivityLog"("organizationId", "createdAt");

ALTER TABLE "ActivityLog"
ADD CONSTRAINT "ActivityLog_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
ON DELETE CASCADE
ON UPDATE CASCADE;
