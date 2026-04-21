import { createHash } from "node:crypto";
import { EmbeddingService, getOpenAIConfig, type ResumeParseResult } from "@ai-powered-ats/ai";
import {
  EmbeddingEntityType,
  Prisma,
  prisma,
  type EmbeddingVector,
} from "@ai-powered-ats/db";
import type { Job } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import type { BackgroundJobData } from "./job-metadata";
import type { RegisteredJobDefinition } from "../registry";

export const EMBEDDING_JOB_NAME = "embedding.create";
const DEFAULT_OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";

export type EmbeddingJobData = BackgroundJobData & {
  entityId: string;
  entityType: "candidate" | "job" | "resume";
  content?: string;
};

type CandidateEmbeddingSnapshot = {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  phone: string | null;
  headline: string | null;
  resumes: Array<{
    id: string;
    extractedText: string | null;
    parsedData: Prisma.JsonValue | null;
    isCurrent: boolean;
    createdAt: Date;
  }>;
};

type ResumeEmbeddingSnapshot = {
  id: string;
  candidateId: string;
  fileName: string;
  extractedText: string | null;
  parsedData: Prisma.JsonValue | null;
  candidate: {
    organizationId: string;
    fullName: string;
    email: string;
    phone: string | null;
    headline: string | null;
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isResumeParseResult(value: unknown): value is ResumeParseResult {
  if (!isRecord(value)) {
    return false;
  }

  const experience = value.experience;
  const education = value.education;

  return (
    typeof value.fullName === "string"
    && (typeof value.email === "string" || value.email === null)
    && (typeof value.phone === "string" || value.phone === null)
    && (typeof value.location === "string" || value.location === null)
    && (typeof value.summary === "string" || value.summary === null)
    && isStringArray(value.skills)
    && Array.isArray(experience)
    && experience.every(
      (entry) =>
        isRecord(entry)
        && typeof entry.company === "string"
        && typeof entry.title === "string"
        && (typeof entry.startDate === "string" || entry.startDate === null)
        && (typeof entry.endDate === "string" || entry.endDate === null)
        && isStringArray(entry.highlights),
    )
    && Array.isArray(education)
    && education.every(
      (entry) =>
        isRecord(entry)
        && typeof entry.institution === "string"
        && typeof entry.degree === "string"
        && (typeof entry.field === "string" || entry.field === null)
        && (typeof entry.graduationYear === "string" || entry.graduationYear === null),
    )
  );
}

function parseStoredResumeData(value: Prisma.JsonValue | null): ResumeParseResult | null {
  if (isRecord(value) && isRecord(value._meta)) {
    return isResumeParseResult(value.data) ? value.data : null;
  }

  return isResumeParseResult(value) ? value : null;
}

function normalizeContent(content: string) {
  return content
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function buildJobContent(input: {
  title: string;
  department: string | null;
  location: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
}) {
  return normalizeContent(
    [
      `Job title: ${input.title}`,
      input.department ? `Department: ${input.department}` : null,
      input.location ? `Location: ${input.location}` : null,
      input.employmentType ? `Employment type: ${input.employmentType}` : null,
      input.experienceLevel ? `Experience level: ${input.experienceLevel}` : null,
      input.requiredSkills.length > 0 ? `Required skills: ${input.requiredSkills.join(", ")}` : null,
      input.preferredSkills.length > 0 ? `Preferred skills: ${input.preferredSkills.join(", ")}` : null,
      `Description:\n${input.description}`,
    ]
      .filter((value): value is string => Boolean(value))
      .join("\n\n"),
  );
}

function buildResumeContent(input: {
  fileName: string;
  extractedText: string | null;
  parsedData: ResumeParseResult | null;
}) {
  const parsedSummary = input.parsedData
    ? [
        `Candidate: ${input.parsedData.fullName}`,
        input.parsedData.summary ? `Summary: ${input.parsedData.summary}` : null,
        input.parsedData.location ? `Location: ${input.parsedData.location}` : null,
        input.parsedData.skills.length > 0 ? `Skills: ${input.parsedData.skills.join(", ")}` : null,
      ]
        .filter((value): value is string => Boolean(value))
        .join("\n")
    : null;

  return normalizeContent(
    [
      `Resume file: ${input.fileName}`,
      parsedSummary,
      input.extractedText ? `Extracted text:\n${input.extractedText}` : null,
    ]
      .filter((value): value is string => Boolean(value))
      .join("\n\n"),
  );
}

function buildCandidateContent(input: {
  fullName: string;
  email: string;
  phone: string | null;
  headline: string | null;
  extractedText: string | null;
  parsedData: ResumeParseResult | null;
}) {
  const parsedResumeSummary = input.parsedData
    ? [
        input.parsedData.summary ? `Summary: ${input.parsedData.summary}` : null,
        input.parsedData.location ? `Location: ${input.parsedData.location}` : null,
        input.parsedData.skills.length > 0 ? `Skills: ${input.parsedData.skills.join(", ")}` : null,
        input.parsedData.experience.length > 0
          ? `Experience: ${input.parsedData.experience
              .map((entry) => `${entry.title} at ${entry.company}`)
              .join("; ")}`
          : null,
        input.parsedData.education.length > 0
          ? `Education: ${input.parsedData.education
              .map((entry) => `${entry.degree} at ${entry.institution}`)
              .join("; ")}`
          : null,
      ]
        .filter((value): value is string => Boolean(value))
        .join("\n")
    : null;

  return normalizeContent(
    [
      `Candidate name: ${input.fullName}`,
      `Email: ${input.email}`,
      input.phone ? `Phone: ${input.phone}` : null,
      input.headline ? `Headline: ${input.headline}` : null,
      parsedResumeSummary,
      input.extractedText ? `Resume text:\n${input.extractedText}` : null,
    ]
      .filter((value): value is string => Boolean(value))
      .join("\n\n"),
  );
}

async function createEmbeddingRecord(input: {
  entityId: string;
  entityType: EmbeddingEntityType;
  organizationId: string;
  sourceText: string;
}) {
  if (!input.sourceText) {
    throw new Error(`Cannot create an embedding for an empty ${input.entityType.toLowerCase()} source.`);
  }

  const vector = await new EmbeddingService().createEmbedding(input.sourceText);

  if (vector.length === 0) {
    throw new Error(`Embedding generation returned an empty vector for ${input.entityType.toLowerCase()}.`);
  }

  return {
    contentHash: createHash("sha256").update(input.sourceText).digest("hex"),
    dimensions: vector.length,
    entityId: input.entityId,
    entityType: input.entityType,
    model: getOpenAIConfig().defaultEmbeddingModel || DEFAULT_OPENAI_EMBEDDING_MODEL,
    organizationId: input.organizationId,
    sourceText: input.sourceText,
    vector,
  };
}

async function upsertEmbeddingRecord(input: {
  entityId: string;
  entityType: EmbeddingEntityType;
  organizationId: string;
  sourceText: string;
}): Promise<EmbeddingVector> {
  const preparedRecord = await createEmbeddingRecord(input);

  return prisma.embeddingVector.upsert({
    where: {
      entityType_entityId: {
        entityType: preparedRecord.entityType,
        entityId: preparedRecord.entityId,
      },
    },
    create: preparedRecord,
    update: {
      organizationId: preparedRecord.organizationId,
      sourceText: preparedRecord.sourceText,
      contentHash: preparedRecord.contentHash,
      model: preparedRecord.model,
      dimensions: preparedRecord.dimensions,
      vector: preparedRecord.vector,
    },
  });
}

async function getJobEmbeddingPayload(entityId: string) {
  const job = await prisma.job.findUnique({
    where: { id: entityId },
  });

  if (!job) {
    throw new Error(`Job ${entityId} was not found.`);
  }

  return {
    entityId: job.id,
    entityType: EmbeddingEntityType.JOB,
    organizationId: job.organizationId,
    sourceText: buildJobContent({
      title: job.title,
      department: job.department,
      location: job.location,
      employmentType: job.employmentType,
      experienceLevel: job.experienceLevel,
      description: job.description,
      requiredSkills: job.requiredSkills,
      preferredSkills: job.preferredSkills,
    }),
  };
}

async function getCandidateEmbeddingPayload(entityId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: entityId },
    include: {
      resumes: {
        orderBy: [
          { isCurrent: "desc" },
          { version: "desc" },
          { createdAt: "desc" },
        ],
        select: {
          id: true,
          extractedText: true,
          parsedData: true,
          isCurrent: true,
          createdAt: true,
        },
      },
    },
  });

  if (!candidate) {
    throw new Error(`Candidate ${entityId} was not found.`);
  }

  const candidateSnapshot = candidate satisfies CandidateEmbeddingSnapshot;
  const currentResume = candidateSnapshot.resumes.find((resume) => resume.isCurrent)
    ?? candidateSnapshot.resumes[0]
    ?? null;

  return {
    entityId: candidateSnapshot.id,
    entityType: EmbeddingEntityType.CANDIDATE,
    organizationId: candidateSnapshot.organizationId,
    sourceText: buildCandidateContent({
      fullName: candidateSnapshot.fullName,
      email: candidateSnapshot.email,
      phone: candidateSnapshot.phone,
      headline: candidateSnapshot.headline,
      extractedText: currentResume?.extractedText ?? null,
      parsedData: parseStoredResumeData(currentResume?.parsedData ?? null),
    }),
  };
}

async function getResumeEmbeddingPayload(entityId: string) {
  const resume = await prisma.resume.findUnique({
    where: { id: entityId },
    include: {
      candidate: {
        select: {
          organizationId: true,
          fullName: true,
          email: true,
          phone: true,
          headline: true,
        },
      },
    },
  });

  if (!resume) {
    throw new Error(`Resume ${entityId} was not found.`);
  }

  const resumeSnapshot = resume satisfies ResumeEmbeddingSnapshot;

  return {
    entityId: resumeSnapshot.id,
    entityType: EmbeddingEntityType.RESUME,
    organizationId: resumeSnapshot.candidate.organizationId,
    sourceText: buildResumeContent({
      fileName: resumeSnapshot.fileName,
      extractedText: resumeSnapshot.extractedText,
      parsedData: parseStoredResumeData(resumeSnapshot.parsedData),
    }),
  };
}

async function buildEmbeddingPayload(data: EmbeddingJobData) {
  switch (data.entityType) {
    case "candidate":
      return getCandidateEmbeddingPayload(data.entityId);
    case "job":
      return getJobEmbeddingPayload(data.entityId);
    case "resume":
      return getResumeEmbeddingPayload(data.entityId);
    default:
      throw new Error(`Unsupported embedding entity type: ${String(data.entityType)}`);
  }
}

export async function processEmbeddingJob(job: Job<EmbeddingJobData>) {
  await job.updateProgress(15);

  const payload = await buildEmbeddingPayload(job.data);
  await job.updateProgress(50);

  const vectorRecord = await upsertEmbeddingRecord(payload);
  await job.updateProgress(100);

  return {
    contentHash: vectorRecord.contentHash,
    dimensions: vectorRecord.dimensions,
    entityId: vectorRecord.entityId,
    entityType: job.data.entityType,
    model: vectorRecord.model,
    processedAt: new Date().toISOString(),
    vectorStatus: "upserted",
  };
}

export const embeddingCreateJob: RegisteredJobDefinition<EmbeddingJobData> = {
  name: EMBEDDING_JOB_NAME,
  queueName: QUEUE_NAMES.aiEmbeddings,
  process: processEmbeddingJob,
};
