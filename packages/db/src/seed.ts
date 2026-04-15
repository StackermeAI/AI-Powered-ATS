import { randomBytes, scryptSync } from "node:crypto";

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, 64).toString("hex");

  return `${salt}:${derivedKey}`;
}

async function main() {
  const organization = await prisma.organization.upsert({
    where: { slug: "demo-org" },
    update: {},
    create: {
      name: process.env.SEED_ORG_NAME ?? "Demo Organization",
      slug: "demo-org",
    },
  });

  await prisma.user.upsert({
    where: { email: process.env.SEED_ADMIN_EMAIL ?? "admin@example.com" },
    update: {
      name: "Platform Admin",
      passwordHash: hashPassword(process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!"),
      role: "ADMIN",
      organizationId: organization.id,
    },
    create: {
      name: "Platform Admin",
      email: process.env.SEED_ADMIN_EMAIL ?? "admin@example.com",
      passwordHash: hashPassword(process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!"),
      role: "ADMIN",
      organizationId: organization.id,
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error: unknown) => {
    console.error("Database seed failed", error);
    await prisma.$disconnect();
    process.exit(1);
  });
