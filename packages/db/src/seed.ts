import { randomBytes, scryptSync } from "node:crypto";

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, 64).toString("hex");

  return `${salt}:${derivedKey}`;
}

async function main() {
  const organizationName = process.env.SEED_ORG_NAME?.trim();
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();

  if (!organizationName || !adminEmail || !adminPassword) {
    console.info(
      "No seed data was created. Set SEED_ORG_NAME, SEED_ADMIN_EMAIL, and SEED_ADMIN_PASSWORD to provision an initial admin.",
    );
    return;
  }

  const organizationSlug = organizationName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const organization = await prisma.organization.upsert({
    where: { slug: organizationSlug },
    update: {},
    create: {
      name: organizationName,
      slug: organizationSlug,
    },
  });

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: "Platform Admin",
      passwordHash: hashPassword(adminPassword),
      role: "ADMIN",
      organizationId: organization.id,
    },
    create: {
      name: "Platform Admin",
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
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
