import { ScoringService, SummaryService, type CandidateScoreResult, type ResumeParseResult } from "@ai-powered-ats/ai";
import {
  EmbeddingEntityType,
  prisma,
  type Prisma,
} from "@ai-powered-ats/db";
import type { Job } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import type { BackgroundJobData } from "./job-metadata";
import type { RegisteredJobDefinition } from "../registry";

export const APPLICATION_SCORE_JOB_NAME = "application.score";

export type ApplicationScoreJobData = BackgroundJobData & {
  applicationId: string;
};

type ParsedJobForScoring = {
  title: string;
  department: string | null;
  location: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  description: string;
};

type ResumeRecord = {
  id: string;
  parsedData: Prisma.JsonValue | null;
  isCurrent: boolean;
};

type ApplicationSnapshot = {
  id: string;
  jobId: string;
  candidateId: string;
  candidate: {
    organizationId: string;
    resumes: ResumeRecord[];
  };
  job: ParsedJobForScoring;
};

const SCORE_PRECISION = 2;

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

function parseStoredResumeData(value: unknown): ResumeParseResult | null {
  if (isRecord(value) && "data" in value) {
    return isResumeParseResult(value.data) ? value.data : null;
  }

  return isResumeParseResult(value) ? value : null;
}

function buildCurrentResumeOrThrow(application: ApplicationSnapshot) {
  const currentResume = application.candidate.resumes.find((resume) => resume.isCurrent)
    ?? application.candidate.resumes[0]
    ?? null;

  if (!currentResume) {
    throw new Error("Application scoring requires a current resume.");
  }

  const parsedResume = parseStoredResumeData(currentResume.parsedData);

  if (!parsedResume) {
    throw new Error("Application scoring requires parsed resume data.");
  }

  return parsedResume;
}

async function findApplicationOrThrow(applicationId: string) {
  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: {
      candidate: {
        select: {
          organizationId: true,
          resumes: {
            orderBy: [
              { isCurrent: "desc" },
              { version: "desc" },
              { createdAt: "desc" },
            ],
            select: {
              id: true,
              parsedData: true,
              isCurrent: true,
            },
          },
        },
      },
      job: {
        select: {
          title: true,
          department: true,
          location: true,
          employmentType: true,
          experienceLevel: true,
          requiredSkills: true,
          preferredSkills: true,
          description: true,
        },
      },
    },
  });

  if (!application) {
    throw new Error(`Application ${applicationId} was not found.`);
  }

  return application satisfies ApplicationSnapshot;
}

function buildApplicationScoreUpdate(scoreResult: CandidateScoreResult) {
  return {
    score: scoreResult.overallScore,
    scoreRecommendation: scoreResult.recommendation,
    matchedSkills: scoreResult.matchedSkills,
    missingSkills: scoreResult.missingSkills,
    strengths: scoreResult.strengths,
    gaps: scoreResult.gaps,
    recommendationSummary: scoreResult.recommendationSummary,
  };
}

function calculateCosineSimilarity(left: number[], right: number[]) {
  if (left.length === 0 || right.length === 0 || left.length !== right.length) {
    throw new Error("Embedding vectors are missing or incompatible.");
  }

  let dotProduct = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;

  for (let index = 0; index < left.length; index += 1) {
    const leftValue = left[index] ?? 0;
    const rightValue = right[index] ?? 0;

    dotProduct += leftValue * rightValue;
    leftMagnitude += leftValue * leftValue;
    rightMagnitude += rightValue * rightValue;
  }

  const denominator = Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude);

  if (denominator === 0) {
    return 0;
  }

  return dotProduct / denominator;
}

function roundScore(value: number) {
  return Number(value.toFixed(SCORE_PRECISION));
}

function normalizeCosineToScore(cosineSimilarity: number) {
  const clampedSimilarity = Math.max(-1, Math.min(1, cosineSimilarity));
  const normalizedScore = ((clampedSimilarity + 1) / 2) * 100;

  return roundScore(normalizedScore);
}

function calculateHybridScore(semanticScore: number, aiScore: number | null) {
  if (aiScore === null || aiScore === undefined) {
    return semanticScore;
  }

  return roundScore((semanticScore * 0.5) + (aiScore * 0.5));
}

function normalizeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

async function calculateSemanticMatch(input: {
  aiScore: number;
  candidateId: string;
  jobId: string;
  organizationId: string;
}) {
  const [candidateVector, jobVector] = await Promise.all([
    prisma.embeddingVector.findFirst({
      where: {
        organizationId: input.organizationId,
        entityType: EmbeddingEntityType.CANDIDATE,
        entityId: input.candidateId,
      },
    }),
    prisma.embeddingVector.findFirst({
      where: {
        organizationId: input.organizationId,
        entityType: EmbeddingEntityType.JOB,
        entityId: input.jobId,
      },
    }),
  ]);

  if (!candidateVector) {
    throw new Error("Candidate vector not found.");
  }

  if (!jobVector) {
    throw new Error("Job vector not found.");
  }

  const cosineSimilarity = calculateCosineSimilarity(candidateVector.vector, jobVector.vector);
  const semanticScore = normalizeCosineToScore(cosineSimilarity);

  return {
    semanticScore,
    hybridScore: calculateHybridScore(semanticScore, input.aiScore),
  };
}

export async function processApplicationScoreJob(job: Job<ApplicationScoreJobData>) {
  try {
    await job.updateProgress(10);

    const application = await findApplicationOrThrow(job.data.applicationId);
    const parsedResume = buildCurrentResumeOrThrow(application);

    await job.updateProgress(30);

    const scoringService = new ScoringService();
    const scoreResult = await scoringService.scoreCandidate({
      parsedJob: JSON.stringify(application.job, null, 2),
      parsedResume: JSON.stringify(parsedResume, null, 2),
    });

    await job.updateProgress(60);

    const [recruiterSummary, semanticMatch] = await Promise.all([
      new SummaryService().generateRecruiterSummary({
        parsedJob: JSON.stringify(application.job, null, 2),
        parsedResume: JSON.stringify(parsedResume, null, 2),
        scoreResult: JSON.stringify(scoreResult, null, 2),
      }),
      calculateSemanticMatch({
        aiScore: scoreResult.overallScore,
        candidateId: application.candidateId,
        jobId: application.jobId,
        organizationId: application.candidate.organizationId,
      }),
    ]);

    await job.updateProgress(85);

    await prisma.application.update({
      where: { id: application.id },
      data: {
        ...buildApplicationScoreUpdate(scoreResult),
        semanticScore: semanticMatch.semanticScore,
        hybridScore: semanticMatch.hybridScore,
        recruiterSummary: recruiterSummary.recruiterSummary,
      },
    });

    await job.updateProgress(100);

    return {
      applicationId: application.id,
      scoredAt: new Date().toISOString(),
      status: "completed",
    };
  } catch (error) {
    throw new Error(
      `Application scoring failed for ${job.data.applicationId}: ${normalizeErrorMessage(error)}`,
    );
  }
}

export const applicationScoreJob: RegisteredJobDefinition<ApplicationScoreJobData> = {
  name: APPLICATION_SCORE_JOB_NAME,
  queueName: QUEUE_NAMES.aiTasks,
  process: processApplicationScoreJob,
};
