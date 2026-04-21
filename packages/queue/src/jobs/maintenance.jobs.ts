import {
  ApplicationStatus,
  InterviewStatus,
  Prisma,
  prisma,
} from "@ai-powered-ats/db";
import type { Job } from "bullmq";

import { addEmailJob, createDeadLetterQueue, createEmailQueue } from "../queues";
import { createRedisClient } from "../connection/redis";
import { getOrganizationAnalyticsCacheKey, getOrganizationAnalyticsCacheTtlSeconds } from "../analytics";
import { QUEUE_NAMES } from "../constants";
import { prepareBackgroundJobData } from "./job-metadata";
import type { BackgroundJobData } from "./job-metadata";
import type { RegisteredJobDefinition } from "../registry";

export const CLEANUP_RUN_JOB_NAME = "maintenance.cleanup";
export const REMINDER_DISPATCH_JOB_NAME = "maintenance.reminders";
export const ANALYTICS_REFRESH_JOB_NAME = "maintenance.analytics-refresh";

export type CleanupJobData = BackgroundJobData & {
  pendingUploadMaxAgeHours: number;
};

export type ReminderDispatchJobData = BackgroundJobData & {
  reminderWindowHours: number;
};

export type AnalyticsRefreshJobData = BackgroundJobData & {
  organizationId?: string | null;
};

type CleanupJobResult = {
  cleanedAt: string;
  prunedDeadLetters: number;
  removedPendingUploads: number;
};

type ReminderDispatchJobResult = {
  enqueuedAt: string;
  remindersQueued: number;
};

type AnalyticsRefreshJobResult = {
  generatedAt: string;
  organizationsRefreshed: number;
};

const STALE_DEAD_LETTER_RETENTION_MS = 1000 * 60 * 60 * 24 * 30;
const INTERVIEW_REMINDER_TTL_SECONDS = 60 * 60 * 24 * 2;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseResumeParseStatus(value: Prisma.JsonValue | null) {
  if (isRecord(value) && isRecord(value._meta) && typeof value._meta.status === "string") {
    return value._meta.status;
  }

  return null;
}

async function processCleanupJob(job: Job<CleanupJobData>): Promise<CleanupJobResult> {
  const cleanedAt = new Date().toISOString();
  const pendingUploadThreshold = new Date(Date.now() - job.data.pendingUploadMaxAgeHours * 60 * 60 * 1000);

  const stalePendingResumes = await prisma.resume.findMany({
    where: {
      createdAt: {
        lt: pendingUploadThreshold,
      },
    },
    select: {
      candidateId: true,
      id: true,
      parsedData: true,
    },
  });

  const stalePendingResumesToDelete = stalePendingResumes
    .filter((resume) => parseResumeParseStatus(resume.parsedData) === "PENDING_UPLOAD")
    .map((resume) => ({
      candidateId: resume.candidateId,
      id: resume.id,
    }));

  const stalePendingResumeIds = stalePendingResumesToDelete.map((resume) => resume.id);

  let removedPendingUploads = 0;

  if (stalePendingResumeIds.length > 0) {
    const deleteResult = await prisma.resume.deleteMany({
      where: {
        id: {
          in: stalePendingResumeIds,
        },
      },
    });

    removedPendingUploads = deleteResult.count;

    const affectedCandidateIds = Array.from(
      new Set(stalePendingResumesToDelete.map((resume) => resume.candidateId)),
    );

    for (const candidateId of affectedCandidateIds) {
      const [currentResume, latestResume] = await Promise.all([
        prisma.resume.findFirst({
          where: {
            candidateId,
            isCurrent: true,
          },
          select: {
            id: true,
          },
        }),
        prisma.resume.findFirst({
          where: {
            candidateId,
          },
          orderBy: [
            { version: "desc" },
            { createdAt: "desc" },
          ],
          select: {
            id: true,
          },
        }),
      ]);

      if (!currentResume && latestResume) {
        await prisma.resume.update({
          where: {
            id: latestResume.id,
          },
          data: {
            isCurrent: true,
          },
        });
      }
    }
  }

  await job.updateProgress(50);

  const deadLetterQueue = createDeadLetterQueue();

  try {
    const staleDeadLetters = await deadLetterQueue.getJobs(["waiting", "delayed", "prioritized"], 0, -1, false);
    const staleCutoff = Date.now() - STALE_DEAD_LETTER_RETENTION_MS;
    const staleDeadLetterJobs = staleDeadLetters.filter((entry) => {
      const deadLetteredAt = Date.parse(entry.data.deadLetteredAt);
      return Number.isFinite(deadLetteredAt) && deadLetteredAt < staleCutoff;
    });

    await Promise.allSettled(staleDeadLetterJobs.map((entry) => entry.remove()));
    await job.updateProgress(100);

    return {
      cleanedAt,
      prunedDeadLetters: staleDeadLetterJobs.length,
      removedPendingUploads,
    };
  } finally {
    await deadLetterQueue.close();
  }
}

async function processReminderDispatchJob(
  job: Job<ReminderDispatchJobData>,
): Promise<ReminderDispatchJobResult> {
  const windowEnd = new Date(Date.now() + job.data.reminderWindowHours * 60 * 60 * 1000);
  const emailQueue = createEmailQueue();
  const redis = createRedisClient();

  try {
    const upcomingInterviews = await prisma.interview.findMany({
      where: {
        scheduledAt: {
          gte: new Date(),
          lte: windowEnd,
        },
        status: InterviewStatus.SCHEDULED,
      },
      include: {
        application: {
          include: {
            candidate: true,
            job: true,
          },
        },
      },
      orderBy: {
        scheduledAt: "asc",
      },
    });

    let remindersQueued = 0;

    for (const interview of upcomingInterviews) {
      const dedupeKey = `reminder:interview:${interview.id}:${interview.scheduledAt.toISOString()}`;
      const wasMarked = await redis.set(dedupeKey, "1", "EX", INTERVIEW_REMINDER_TTL_SECONDS, "NX");

      if (wasMarked !== "OK") {
        continue;
      }

      await addEmailJob(emailQueue, prepareBackgroundJobData({
        to: interview.application.candidate.email,
        subject: `Interview reminder for ${interview.application.job.title}`,
        template: "interview-reminder",
        payload: {
          candidateName: interview.application.candidate.fullName,
          interviewId: interview.id,
          jobTitle: interview.application.job.title,
          scheduledAt: interview.scheduledAt.toISOString(),
        },
      }, {
        entityId: interview.id,
        entityType: "interview",
        operation: "email.interview-reminder",
        queueName: QUEUE_NAMES.emailDelivery,
        source: "worker",
        trigger: "scheduled-reminder-dispatch",
      }), {
        jobId: `email:interview-reminder:${interview.id}:${interview.scheduledAt.getTime()}`,
      });

      remindersQueued += 1;
    }

    await job.updateProgress(100);

    return {
      enqueuedAt: new Date().toISOString(),
      remindersQueued,
    };
  } finally {
    await Promise.allSettled([
      emailQueue.close(),
      redis.quit(),
    ]);
  }
}

async function buildOrganizationAnalyticsSnapshot(organizationId: string) {
  const [jobCounts, candidateCount, applicationCounts, recentApplications, interviewCount] = await Promise.all([
    prisma.job.groupBy({
      by: ["status"],
      where: {
        organizationId,
      },
      _count: {
        _all: true,
      },
    }),
    prisma.candidate.count({
      where: {
        organizationId,
      },
    }),
    prisma.application.groupBy({
      by: ["status"],
      where: {
        candidate: {
          organizationId,
        },
        job: {
          organizationId,
        },
      },
      _count: {
        _all: true,
      },
    }),
    prisma.application.findMany({
      where: {
        candidate: {
          organizationId,
        },
        job: {
          organizationId,
        },
      },
      select: {
        appliedAt: true,
        activityLogs: {
          where: {
            type: "APPLICATION_STAGE_CHANGED",
          },
          orderBy: {
            createdAt: "asc",
          },
          select: {
            createdAt: true,
            metadata: true,
          },
        },
      },
      take: 200,
      orderBy: {
        appliedAt: "desc",
      },
    }),
    prisma.interview.count({
      where: {
        application: {
          candidate: {
            organizationId,
          },
          job: {
            organizationId,
          },
        },
        status: InterviewStatus.SCHEDULED,
        scheduledAt: {
          gte: new Date(),
          lte: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
        },
      },
    }),
  ]);

  const publishedJobs = jobCounts.find((entry) => entry.status === "PUBLISHED")?._count._all ?? 0;
  const draftJobs = jobCounts.find((entry) => entry.status === "DRAFT")?._count._all ?? 0;
  const activeApplications = applicationCounts
    .filter((entry) => entry.status !== ApplicationStatus.REJECTED && entry.status !== ApplicationStatus.HIRED)
    .reduce((sum, entry) => sum + entry._count._all, 0);

  const averageHoursToScreenSamples = recentApplications
    .map((application) => {
      const screeningEvent = application.activityLogs.find((log) => {
        if (!isRecord(log.metadata)) {
          return false;
        }

        return log.metadata.toStatus === ApplicationStatus.SCREENING;
      });

      if (!screeningEvent) {
        return null;
      }

      const hours = (screeningEvent.createdAt.getTime() - application.appliedAt.getTime()) / (1000 * 60 * 60);
      return hours >= 0 ? hours : null;
    })
    .filter((value): value is number => typeof value === "number");

  const averageHoursToScreen = averageHoursToScreenSamples.length > 0
    ? Number(
        (
          averageHoursToScreenSamples.reduce((sum, hours) => sum + hours, 0)
          / averageHoursToScreenSamples.length
        ).toFixed(2),
      )
    : null;

  return {
    generatedAt: new Date().toISOString(),
    organizationId,
    totals: {
      activeApplications,
      candidates: candidateCount,
      draftJobs,
      publishedJobs,
    },
    pipeline: {
      applied: applicationCounts.find((entry) => entry.status === ApplicationStatus.APPLIED)?._count._all ?? 0,
      hired: applicationCounts.find((entry) => entry.status === ApplicationStatus.HIRED)?._count._all ?? 0,
      interview: applicationCounts.find((entry) => entry.status === ApplicationStatus.INTERVIEW)?._count._all ?? 0,
      offer: applicationCounts.find((entry) => entry.status === ApplicationStatus.OFFER)?._count._all ?? 0,
      rejected: applicationCounts.find((entry) => entry.status === ApplicationStatus.REJECTED)?._count._all ?? 0,
      screening: applicationCounts.find((entry) => entry.status === ApplicationStatus.SCREENING)?._count._all ?? 0,
    },
    velocity: {
      averageHoursToScreen,
      openInterviewsNext7Days: interviewCount,
    },
  };
}

async function processAnalyticsRefreshJob(
  job: Job<AnalyticsRefreshJobData>,
): Promise<AnalyticsRefreshJobResult> {
  const redis = createRedisClient();

  try {
    const organizations = job.data.organizationId
      ? [{ id: job.data.organizationId }]
      : await prisma.organization.findMany({
          select: {
            id: true,
          },
          orderBy: {
            createdAt: "asc",
          },
        });

    let refreshed = 0;

    for (const [index, organization] of organizations.entries()) {
      const snapshot = await buildOrganizationAnalyticsSnapshot(organization.id);
      await redis.set(
        getOrganizationAnalyticsCacheKey(organization.id),
        JSON.stringify(snapshot),
        "EX",
        getOrganizationAnalyticsCacheTtlSeconds(),
      );
      refreshed += 1;

      const progress = Math.round(((index + 1) / Math.max(organizations.length, 1)) * 100);
      await job.updateProgress(progress);
    }

    return {
      generatedAt: new Date().toISOString(),
      organizationsRefreshed: refreshed,
    };
  } finally {
    await redis.quit();
  }
}

export const cleanupJob: RegisteredJobDefinition<CleanupJobData, CleanupJobResult> = {
  name: CLEANUP_RUN_JOB_NAME,
  queueName: QUEUE_NAMES.maintenance,
  process: processCleanupJob,
};

export const reminderDispatchJob: RegisteredJobDefinition<
  ReminderDispatchJobData,
  ReminderDispatchJobResult
> = {
  name: REMINDER_DISPATCH_JOB_NAME,
  queueName: QUEUE_NAMES.maintenance,
  process: processReminderDispatchJob,
};

export const analyticsRefreshJob: RegisteredJobDefinition<
  AnalyticsRefreshJobData,
  AnalyticsRefreshJobResult
> = {
  name: ANALYTICS_REFRESH_JOB_NAME,
  queueName: QUEUE_NAMES.maintenance,
  process: processAnalyticsRefreshJob,
};
