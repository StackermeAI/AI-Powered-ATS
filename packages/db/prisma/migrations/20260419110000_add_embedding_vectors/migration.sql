CREATE TYPE "EmbeddingEntityType" AS ENUM ('JOB', 'RESUME', 'CANDIDATE');

CREATE TABLE "EmbeddingVector" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "entityType" "EmbeddingEntityType" NOT NULL,
  "entityId" TEXT NOT NULL,
  "sourceText" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "dimensions" INTEGER NOT NULL,
  "vector" DOUBLE PRECISION[] NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EmbeddingVector_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EmbeddingVector_entityType_entityId_key" ON "EmbeddingVector"("entityType", "entityId");
CREATE INDEX "EmbeddingVector_organizationId_entityType_idx" ON "EmbeddingVector"("organizationId", "entityType");

ALTER TABLE "EmbeddingVector"
ADD CONSTRAINT "EmbeddingVector_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
