import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import * as path from "node:path";
import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { ResumeService, EmbeddingService, getOpenAIConfig, type ResumeParseResult } from "@ai-powered-ats/ai";
import {
  EmbeddingEntityType,
  Prisma,
  prisma,
  type EmbeddingVector,
} from "@ai-powered-ats/db";
import { PDFParse } from "pdf-parse";
import mammoth from "mammoth";
import type { Job } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import type { BackgroundJobData } from "./job-metadata";
import type { RegisteredJobDefinition } from "../registry";

export const RESUME_PARSE_JOB_NAME = "resume.parse";

export type ResumeParseJobData = BackgroundJobData & {
  resumeId: string;
};

type ResumeParseStatus =
  | "PENDING_UPLOAD"
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED";

const DEFAULT_UPLOAD_STORAGE_DIR = "storage/uploads";
const DEFAULT_FILE_STORAGE_PROVIDER = "local";
const DEFAULT_S3_KEY_PREFIX = "ats";
const DEFAULT_OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";

type ResumeCandidateSnapshot = {
  organizationId: string;
  fullName: string;
  email: string;
  phone: string | null;
  headline: string | null;
};

type StoredResumeSnapshot = {
  id: string;
  candidateId: string;
  fileName: string;
  storagePath: string;
  mimeType: string;
  parsedData: Prisma.JsonValue | null;
  candidate: ResumeCandidateSnapshot;
};

let s3Client: S3Client | null = null;

function createStoredResumeParseState(
  status: ResumeParseStatus,
  options?: {
    completedAt?: string | null;
    data?: ResumeParseResult | null;
    error?: string | null;
    startedAt?: string | null;
  },
) {
  return {
    _meta: {
      completedAt: options?.completedAt ?? null,
      error: options?.error ?? null,
      startedAt: options?.startedAt ?? null,
      status,
    },
    ...(options?.data ? { data: options.data } : {}),
  };
}

function getOptionalEnv(name: string) {
  const value = process.env[name]?.trim();

  return value ? value : undefined;
}

function getFileStorageProvider() {
  return process.env.FILE_STORAGE_PROVIDER === "s3" ? "s3" : DEFAULT_FILE_STORAGE_PROVIDER;
}

function getUploadsStorageRoot() {
  const configuredPath = process.env.UPLOAD_STORAGE_DIR?.trim();
  const relativePath =
    configuredPath && configuredPath.length > 0 ? configuredPath : DEFAULT_UPLOAD_STORAGE_DIR;

  return path.resolve(process.cwd(), relativePath);
}

function getS3BucketName() {
  return process.env.S3_BUCKET_NAME?.trim() ?? "";
}

function getS3Region() {
  return process.env.S3_REGION?.trim() ?? "";
}

function getS3Endpoint() {
  const endpoint = process.env.S3_ENDPOINT?.trim();

  return endpoint && endpoint.length > 0 ? endpoint : undefined;
}

function getS3ForcePathStyle() {
  return process.env.S3_FORCE_PATH_STYLE === "true";
}

function getS3Client() {
  if (s3Client) {
    return s3Client;
  }

  s3Client = new S3Client({
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
    },
    endpoint: getS3Endpoint(),
    forcePathStyle: getS3ForcePathStyle(),
    region: getS3Region(),
  });

  return s3Client;
}

async function downloadResumeBuffer(storagePath: string) {
  if (!storagePath) {
    throw new Error("Resume storage path is missing.");
  }

  if (getFileStorageProvider() === "s3") {
    const bucket = getS3BucketName();

    if (!bucket) {
      throw new Error("S3 bucket name is not configured.");
    }

    const response = await getS3Client().send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: storagePath,
      }),
    );

    if (!response.Body) {
      throw new Error("Resume object body is empty.");
    }

    const bytes = await response.Body.transformToByteArray();

    return Buffer.from(bytes);
  }

  const absolutePath = path.join(getUploadsStorageRoot(), ...storagePath.split("/"));

  return readFile(absolutePath);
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

function collectTextRuns(content: string) {
  const normalized = content.replace(/\u0000/g, " ");

  return normalized.match(/[A-Za-z0-9][^\x00-\x08\x0B\x0C\x0E-\x1F]{2,}/g) ?? [];
}

async function extractPdfText(buffer: Buffer) {
  const parser = new PDFParse({ data: buffer });

  try {
    const result = await parser.getText();
    return result.text;
  } finally {
    await parser.destroy().catch(() => undefined);
  }
}

async function extractDocxText(buffer: Buffer) {
  const result = await mammoth.extractRawText({ buffer });

  return result.value;
}

function extractLegacyDocText(buffer: Buffer) {
  const utf16Matches = collectTextRuns(buffer.toString("utf16le"));
  const latin1Matches = collectTextRuns(buffer.toString("latin1"));

  return [...utf16Matches, ...latin1Matches].join("\n");
}

async function extractResumeText(input: { buffer: Buffer; fileName: string }) {
  const extension = path.extname(input.fileName).toLowerCase();

  switch (extension) {
    case ".pdf":
      return extractPdfText(input.buffer);
    case ".docx":
      return extractDocxText(input.buffer);
    case ".doc":
      return extractLegacyDocText(input.buffer);
    default:
      throw new Error(`Resume parsing supports these formats: .pdf, .doc, .docx`);
  }
}

async function parseResumeFile(input: { buffer: Buffer; fileName: string }) {
  const extractedText = normalizeContent(await extractResumeText(input));

  if (extractedText.length < 20) {
    throw new Error("Unable to extract enough text from the uploaded resume for AI parsing.");
  }

  const parsedData = await new ResumeService().parseResume(extractedText);

  return {
    extractedText,
    parsedData,
  };
}

function buildResumeContent(input: {
  fileName: string;
  extractedText: string;
  parsedData: ResumeParseResult;
}) {
  const parsedSummary = [
    `Candidate: ${input.parsedData.fullName}`,
    input.parsedData.summary ? `Summary: ${input.parsedData.summary}` : null,
    input.parsedData.location ? `Location: ${input.parsedData.location}` : null,
    input.parsedData.skills.length > 0 ? `Skills: ${input.parsedData.skills.join(", ")}` : null,
  ]
    .filter((value): value is string => Boolean(value))
    .join("\n");

  return normalizeContent(
    [
      `Resume file: ${input.fileName}`,
      parsedSummary,
      `Extracted text:\n${input.extractedText}`,
    ]
      .filter((value): value is string => Boolean(value))
      .join("\n\n"),
  );
}

function buildCandidateContent(input: {
  candidate: ResumeCandidateSnapshot;
  extractedText: string;
  parsedData: ResumeParseResult;
}) {
  const parsedResumeSummary = [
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
    .join("\n");

  return normalizeContent(
    [
      `Candidate name: ${input.candidate.fullName}`,
      `Email: ${input.candidate.email}`,
      input.candidate.phone ? `Phone: ${input.candidate.phone}` : null,
      input.candidate.headline ? `Headline: ${input.candidate.headline}` : null,
      parsedResumeSummary,
      `Resume text:\n${input.extractedText}`,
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

async function upsertEmbeddingRecord(
  tx: Prisma.TransactionClient,
  input: {
    entityId: string;
    entityType: EmbeddingEntityType;
    organizationId: string;
    sourceText: string;
  },
): Promise<EmbeddingVector> {
  const preparedRecord = await createEmbeddingRecord(input);

  return tx.embeddingVector.upsert({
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

async function findResumeOrThrow(resumeId: string) {
  const resume = await prisma.resume.findUnique({
    where: { id: resumeId },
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
    throw new Error(`Resume ${resumeId} was not found.`);
  }

  return resume satisfies StoredResumeSnapshot;
}

function normalizeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

export async function processResumeParseJob(job: Job<ResumeParseJobData>) {
  const resume = await findResumeOrThrow(job.data.resumeId);
  const startedAt = new Date();

  await prisma.resume.update({
    where: { id: resume.id },
    data: {
      parsedData: createStoredResumeParseState("PROCESSING", {
        startedAt: startedAt.toISOString(),
      }) as Prisma.InputJsonValue,
    },
  });
  await job.updateProgress(10);

  try {
    const buffer = await downloadResumeBuffer(resume.storagePath);
    await job.updateProgress(30);

    const parsedResume = await parseResumeFile({
      buffer,
      fileName: resume.fileName,
    });
    await job.updateProgress(65);

    const resumeContent = buildResumeContent({
      fileName: resume.fileName,
      extractedText: parsedResume.extractedText,
      parsedData: parsedResume.parsedData,
    });
    const candidateContent = buildCandidateContent({
      candidate: resume.candidate,
      extractedText: parsedResume.extractedText,
      parsedData: parsedResume.parsedData,
    });

    const completedAt = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.resume.update({
        where: { id: resume.id },
        data: {
          extractedText: parsedResume.extractedText,
          parsedData: createStoredResumeParseState("COMPLETED", {
            completedAt: completedAt.toISOString(),
            data: parsedResume.parsedData,
            startedAt: startedAt.toISOString(),
          }) as Prisma.InputJsonValue,
        },
      });

      await Promise.all([
        upsertEmbeddingRecord(tx, {
          entityId: resume.id,
          entityType: EmbeddingEntityType.RESUME,
          organizationId: resume.candidate.organizationId,
          sourceText: resumeContent,
        }),
        upsertEmbeddingRecord(tx, {
          entityId: resume.candidateId,
          entityType: EmbeddingEntityType.CANDIDATE,
          organizationId: resume.candidate.organizationId,
          sourceText: candidateContent,
        }),
      ]);

      await tx.candidate.update({
        where: { id: resume.candidateId },
        data: { updatedAt: completedAt },
      });
    });

    await job.updateProgress(100);

    return {
      candidateId: resume.candidateId,
      parseStatus: "COMPLETED",
      parsedAt: completedAt.toISOString(),
      resumeId: resume.id,
    };
  } catch (error) {
    const message = normalizeErrorMessage(error);

    await prisma.resume.update({
      where: { id: resume.id },
      data: {
        parsedData: createStoredResumeParseState("FAILED", {
          completedAt: new Date().toISOString(),
          error: message,
          startedAt: startedAt.toISOString(),
        }) as Prisma.InputJsonValue,
      },
    });

    throw error;
  }
}

export const resumeParseJob: RegisteredJobDefinition<ResumeParseJobData> = {
  name: RESUME_PARSE_JOB_NAME,
  queueName: QUEUE_NAMES.resumeProcessing,
  process: processResumeParseJob,
};
