ALTER TABLE "Resume"
ADD COLUMN IF NOT EXISTS "applicationId" TEXT,
ADD COLUMN IF NOT EXISTS "storagePath" TEXT NOT NULL DEFAULT '',
ADD COLUMN IF NOT EXISTS "mimeType" TEXT NOT NULL DEFAULT 'application/octet-stream',
ADD COLUMN IF NOT EXISTS "fileSizeBytes" INTEGER NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_name = 'Resume_applicationId_fkey'
      AND table_name = 'Resume'
  ) THEN
    ALTER TABLE "Resume"
    ADD CONSTRAINT "Resume_applicationId_fkey"
    FOREIGN KEY ("applicationId") REFERENCES "Application"("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Resume_candidateId_idx" ON "Resume"("candidateId");
CREATE INDEX IF NOT EXISTS "Resume_applicationId_idx" ON "Resume"("applicationId");
