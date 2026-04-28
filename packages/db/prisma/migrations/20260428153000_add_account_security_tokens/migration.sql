CREATE TYPE "SecurityTokenType" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

ALTER TABLE "User"
  ADD COLUMN "emailVerifiedAt" TIMESTAMP(3);

CREATE TABLE "SecurityToken" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "type" "SecurityTokenType" NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SecurityToken_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SecurityToken_tokenHash_key" ON "SecurityToken"("tokenHash");
CREATE INDEX "SecurityToken_userId_type_consumedAt_idx" ON "SecurityToken"("userId", "type", "consumedAt");
CREATE INDEX "SecurityToken_expiresAt_idx" ON "SecurityToken"("expiresAt");

ALTER TABLE "SecurityToken"
  ADD CONSTRAINT "SecurityToken_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
