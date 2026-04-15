import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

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
      role: "ADMIN",
      organizationId: organization.id,
    },
    create: {
      name: "Platform Admin",
      email: process.env.SEED_ADMIN_EMAIL ?? "admin@example.com",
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
