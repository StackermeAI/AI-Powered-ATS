import {
  Candidate,
  Job,
  JobStatus,
  Organization,
  Prisma,
  PrismaClient,
  Resume,
  User,
  UserRole,
} from "@prisma/client";

declare global {
  // Reuse the Prisma client during local development hot reloads.
  var __prisma__: PrismaClient | undefined;
}

export const prisma =
  global.__prisma__ ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  global.__prisma__ = prisma;
}

export { PrismaClient };
export { Candidate, Job, JobStatus, Organization, Prisma, Resume, User, UserRole };
