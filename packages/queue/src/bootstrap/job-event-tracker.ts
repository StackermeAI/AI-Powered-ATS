import type { Job, Worker } from "bullmq";
import {
  captureException,
  createStructuredLogger,
  metrics,
  sendQueueFailureAlert,
} from "@ai-powered-ats/observability";

import type { QueueName } from "../constants";
import { createDeadLetterQueue, addDeadLetterJob } from "../queues/dead-letter.queue";
import {
  buildBackgroundJobStatusMetadata,
  extractBackgroundJobMetadata,
  extractBackgroundJobStatusMetadata,
  extractProgressPercent,
  withBackgroundJobStatus,
  type BackgroundJobLifecycleStatus,
} from "../jobs/job-metadata";
import { mergeRetryPolicy, retryPolicies } from "../config/retry-policy";

type EventLogLevel = "error" | "info";

type ManagedWorker = {
  name: string;
  worker: Worker;
};

const deadLetterQueue = createDeadLetterQueue();
const logger = createStructuredLogger({ component: "bullmq", runtime: "worker" });

function normalizeErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

function stringifyEventPayload(payload: Record<string, unknown>) {
  try {
    return JSON.stringify(payload);
  } catch {
    return JSON.stringify({
      ...payload,
      details: "Unable to serialize event payload",
    });
  }
}

async function persistJobLifecycleEvent(
  job: Job | undefined,
  input: {
    error?: unknown;
    level?: EventLogLevel;
    previousStatus?: string;
    progressPercent?: number | null;
    result?: unknown;
    status: BackgroundJobLifecycleStatus;
    timestamp?: string;
  },
) {
  if (!job) {
    return;
  }

  const timestamp = input.timestamp ?? new Date().toISOString();
  const existingStatus = extractBackgroundJobStatusMetadata(job.data);
  const queueName = job.queueName as QueueName;
  const nextStatus = buildBackgroundJobStatusMetadata({
    attemptsMade: Math.max(existingStatus?.attemptsMade ?? 0, job.attemptsMade + 1),
    completedAt: input.status === "completed" ? timestamp : existingStatus?.completedAt ?? null,
    existing: existingStatus,
    failedAt: input.status === "failed" ? timestamp : existingStatus?.failedAt ?? null,
    lastError: input.error ? normalizeErrorMessage(input.error) : null,
    lastEventAt: timestamp,
    progressPercent:
      input.status === "completed"
        ? 100
        : input.progressPercent ?? extractProgressPercent(job, existingStatus?.progressPercent ?? 0),
    queueName,
    startedAt: input.status === "active" ? timestamp : existingStatus?.startedAt ?? null,
    status: input.status,
  });

  const nextData = withBackgroundJobStatus(job.data as Record<string, unknown>, nextStatus);
  const eventPayload = {
    attemptsMade: nextStatus.attemptsMade,
    event: `job.${input.status}`,
    jobId: job.id,
    jobMetadata: extractBackgroundJobMetadata(nextData),
    jobName: job.name,
    jobStatus: nextStatus,
    previousStatus: input.previousStatus ?? null,
    queueName,
    ...(input.error ? { error: normalizeErrorMessage(input.error) } : {}),
    ...(input.result !== undefined ? { result: input.result } : {}),
  };
  const serializedPayload = stringifyEventPayload(eventPayload);
  if ((input.level ?? "info") === "error") {
    logger.error("BullMQ lifecycle event", eventPayload, input.error);
  } else {
    logger.info("BullMQ lifecycle event", eventPayload);
  }

  await Promise.allSettled([
    job.updateData(nextData),
    job.log(serializedPayload),
  ]);

  if (input.status === "failed") {
    metrics.counter("queue_job_failures_total", "Total failed queue jobs", {
      job_name: job.name,
      queue: queueName,
    });
    void captureException(input.error ?? new Error(`Job ${job.name} failed`), {
      attemptsMade: nextStatus.attemptsMade,
      jobId: job.id,
      jobName: job.name,
      queueName,
      runtime: "worker",
    });
    await maybeDeadLetterJob(job, nextData, input.error, timestamp);
  }
}

function getRetryLimit(job: Job) {
  return typeof job.opts.attempts === "number" && Number.isInteger(job.opts.attempts)
    ? job.opts.attempts
    : 1;
}

async function maybeDeadLetterJob(
  job: Job,
  nextData: Record<string, unknown>,
  error: unknown,
  timestamp: string,
) {
  const retryLimit = getRetryLimit(job);
  const attemptsMade = job.attemptsMade + 1;
  const failureReason = normalizeErrorMessage(error);

  void sendQueueFailureAlert({
    attemptsMade,
    error: failureReason,
    jobId: String(job.id ?? "unknown"),
    jobName: job.name,
    queueName: job.queueName,
    retryLimit,
    timestamp,
  });

  if (attemptsMade < retryLimit) {
    return;
  }

  const metadata = extractBackgroundJobMetadata(nextData);
  const status = extractBackgroundJobStatusMetadata(nextData);

  await addDeadLetterJob(deadLetterQueue, {
    attemptsMade,
    deadLetteredAt: timestamp,
    failedAt: status?.failedAt ?? timestamp,
    failureReason,
    jobId: String(job.id ?? "unknown"),
    jobMetadata: metadata
      ? {
          ...metadata,
          source: metadata.source,
        }
      : null,
    jobName: job.name,
    jobStatus: status
      ? {
          ...status,
          queueName: status.queueName,
          status: status.status,
        }
      : null,
    originalData: nextData,
    originalQueueName: job.queueName,
    retryLimit,
  }, mergeRetryPolicy(retryPolicies.deadLetter, {
    jobId: `dead-letter:${job.queueName}:${job.id ?? job.name}`,
  }));
}

export function attachWorkerLifecycleTracking(entry: ManagedWorker) {
  entry.worker.on("ready", () => {
    logger.info("Worker ready", { worker: entry.name });
  });

  entry.worker.on("active", (job, previousStatus) => {
    void persistJobLifecycleEvent(job, {
      previousStatus,
      progressPercent: 0,
      status: "active",
    });
  });

  entry.worker.on("progress", (job, progress) => {
    const normalizedProgress = typeof progress === "number" && Number.isFinite(progress)
      ? Math.max(0, Math.min(100, progress))
      : extractProgressPercent(job, null);

    void persistJobLifecycleEvent(job, {
      progressPercent: normalizedProgress,
      status: "active",
    });
  });

  entry.worker.on("completed", (job, result) => {
    metrics.counter("queue_jobs_completed_total", "Total completed queue jobs", {
      job_name: job.name,
      queue: job.queueName,
      worker: entry.name,
    });
    void persistJobLifecycleEvent(job, {
      progressPercent: 100,
      result,
      status: "completed",
    });
  });

  entry.worker.on("failed", (job, error) => {
    void persistJobLifecycleEvent(job, {
      error,
      level: "error",
      status: "failed",
    });
  });

  entry.worker.on("error", (error) => {
    logger.error("Worker error", { worker: entry.name }, error);
    void captureException(error, {
      runtime: "worker",
      worker: entry.name,
    });
  });
}

export async function closeJobEventTrackerResources() {
  await deadLetterQueue.close();
}
