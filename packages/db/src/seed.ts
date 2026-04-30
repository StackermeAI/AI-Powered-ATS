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

  const admin = await prisma.user.upsert({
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

  await prisma.organization.update({
    where: { id: organization.id },
    data: { ownerId: admin.id },
  });

  await prisma.organizationSubscription.upsert({
    where: { organizationId: organization.id },
    update: {
      plan: "TRIAL",
      status: "TRIALING",
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
    create: {
      organizationId: organization.id,
      plan: "TRIAL",
      status: "TRIALING",
      trialEndsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
    },
  });

  const job = await prisma.job.upsert({
    where: {
      organizationId_slug: {
        organizationId: organization.id,
        slug: "senior-full-stack-engineer",
      },
    },
    update: {
      status: "PUBLISHED",
    },
    create: {
      organizationId: organization.id,
      title: "Senior Full Stack Engineer",
      slug: "senior-full-stack-engineer",
      department: "Engineering",
      location: "Remote",
      employmentType: "Full-time",
      experienceLevel: "Senior",
      description:
        "Own product features across a TypeScript, React, Node.js, and PostgreSQL stack. Partner with product and design to ship reliable hiring workflow software.",
      requiredSkills: ["TypeScript", "React", "Node.js", "PostgreSQL"],
      preferredSkills: ["Prisma", "NestJS", "AWS"],
      status: "PUBLISHED",
    },
  });

  const candidate = await prisma.candidate.upsert({
    where: {
      organizationId_email: {
        organizationId: organization.id,
        email: "avery.candidate@example.com",
      },
    },
    update: {
      fullName: "Avery Candidate",
      headline: "Full-stack engineer with product-led SaaS experience",
    },
    create: {
      organizationId: organization.id,
      fullName: "Avery Candidate",
      email: "avery.candidate@example.com",
      phone: "+1 555 0100",
      headline: "Full-stack engineer with product-led SaaS experience",
    },
  });

  const application = await prisma.application.upsert({
    where: {
      candidateId_jobId: {
        candidateId: candidate.id,
        jobId: job.id,
      },
    },
    update: {
      score: 87,
      semanticScore: 84,
      hybridScore: 86,
      scoreRecommendation: "STRONG_MATCH",
      recruiterSummary:
        "Avery is a strong fit for the role based on TypeScript, React, Node.js, and SaaS product delivery experience.",
    },
    create: {
      candidateId: candidate.id,
      jobId: job.id,
      status: "SCREENING",
      source: "Demo application",
      score: 87,
      semanticScore: 84,
      hybridScore: 86,
      scoreRecommendation: "STRONG_MATCH",
      matchedSkills: ["TypeScript", "React", "Node.js"],
      missingSkills: ["AWS"],
      strengths: ["Strong full-stack delivery", "Relevant SaaS product experience"],
      gaps: ["Cloud infrastructure depth should be validated in interview"],
      recommendationSummary: "Advance to recruiter screen.",
      recruiterSummary:
        "Avery is a strong fit for the role based on TypeScript, React, Node.js, and SaaS product delivery experience.",
    },
  });

  const existingResume = await prisma.resume.findFirst({
    where: {
      candidateId: candidate.id,
      applicationId: application.id,
      fileName: "avery-candidate-demo-resume.txt",
    },
  });

  if (!existingResume) {
    const latestResume = await prisma.resume.findFirst({
      orderBy: { version: "desc" },
      where: { candidateId: candidate.id },
    });

    await prisma.resume.updateMany({
      where: { candidateId: candidate.id },
      data: { isCurrent: false },
    });

    await prisma.resume.create({
      data: {
        candidateId: candidate.id,
        applicationId: application.id,
        fileName: "avery-candidate-demo-resume.txt",
        fileUrl: "/demo/avery-candidate-demo-resume.txt",
        storagePath: "demo/avery-candidate-demo-resume.txt",
        mimeType: "text/plain",
        fileSizeBytes: 512,
        version: (latestResume?.version ?? 0) + 1,
        isCurrent: true,
        extractedText:
          "Senior full-stack engineer experienced with TypeScript, React, Node.js, PostgreSQL, Prisma, and SaaS product delivery.",
        parsedData: {
          skills: ["TypeScript", "React", "Node.js", "PostgreSQL", "Prisma"],
          yearsOfExperience: 7,
        },
      },
    });
  }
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
