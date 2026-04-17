ALTER TABLE "Resume"
ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN IF NOT EXISTS "isCurrent" BOOLEAN NOT NULL DEFAULT FALSE;

WITH ranked_resumes AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (
      PARTITION BY "candidateId"
      ORDER BY "createdAt" ASC, "id" ASC
    ) AS version_number,
    ROW_NUMBER() OVER (
      PARTITION BY "candidateId"
      ORDER BY "createdAt" DESC, "id" DESC
    ) AS current_rank
  FROM "Resume"
)
UPDATE "Resume" AS resume
SET
  "version" = ranked_resumes.version_number,
  "isCurrent" = ranked_resumes.current_rank = 1
FROM ranked_resumes
WHERE resume."id" = ranked_resumes."id";

CREATE INDEX IF NOT EXISTS "Resume_candidateId_isCurrent_idx" ON "Resume"("candidateId", "isCurrent");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Resume_candidateId_version_key'
  ) THEN
    ALTER TABLE "Resume"
    ADD CONSTRAINT "Resume_candidateId_version_key"
    UNIQUE ("candidateId", "version");
  END IF;
END $$;
