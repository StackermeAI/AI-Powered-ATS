import { randomBytes, scryptSync } from "node:crypto";

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, 64).toString("hex");

  return `${salt}:${derivedKey}`;
}

async function main() {
  const seedAdminEmail = process.env.SEED_ADMIN_EMAIL;
  const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!seedAdminEmail || !seedAdminPassword) {
    throw new Error("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are required to seed an admin user.");
  }

  const organization = await prisma.organization.upsert({
    where: { slug: process.env.SEED_ORG_SLUG ?? "initial-organization" },
    update: {},
    create: {
      name: process.env.SEED_ORG_NAME ?? "Initial Organization",
      slug: process.env.SEED_ORG_SLUG ?? "initial-organization",
    },
  });

  await prisma.user.upsert({
    where: { email: seedAdminEmail },
    update: {
      name: "Platform Admin",
      passwordHash: hashPassword(seedAdminPassword),
      role: "ADMIN",
      organizationId: organization.id,
    },
    create: {
      name: "Platform Admin",
      email: seedAdminEmail,
      passwordHash: hashPassword(seedAdminPassword),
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
