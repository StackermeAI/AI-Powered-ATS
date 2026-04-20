ALTER TABLE "Note"
ADD COLUMN IF NOT EXISTS "parentId" TEXT,
ADD COLUMN IF NOT EXISTS "isInternal" BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS "Note_candidateId_createdAt_idx" ON "Note"("candidateId", "createdAt");
CREATE INDEX IF NOT EXISTS "Note_applicationId_createdAt_idx" ON "Note"("applicationId", "createdAt");
CREATE INDEX IF NOT EXISTS "Note_parentId_createdAt_idx" ON "Note"("parentId", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Note_parentId_fkey'
  ) THEN
    ALTER TABLE "Note"
    ADD CONSTRAINT "Note_parentId_fkey"
    FOREIGN KEY ("parentId") REFERENCES "Note"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
  END IF;
END $$;
