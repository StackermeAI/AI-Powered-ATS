import type { Job, Worker } from "bullmq";

import type { QueueName } from "../constants";
import {
  buildBackgroundJobStatusMetadata,
  extractBackgroundJobMetadata,
  extractBackgroundJobStatusMetadata,
  extractProgressPercent,
  withBackgroundJobStatus,
  type BackgroundJobLifecycleStatus,
} from "../jobs/job-metadata";

type EventLogLevel = "error" | "info";

type ManagedWorker = {
  name: string;
  worker: Worker;
};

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
  const logger = (input.level ?? "info") === "error" ? console.error : console.info;

  logger(`[bullmq:event] ${serializedPayload}`);

  await Promise.allSettled([
    job.updateData(nextData),
    job.log(serializedPayload),
  ]);
}

export function attachWorkerLifecycleTracking(entry: ManagedWorker) {
  entry.worker.on("ready", () => {
    console.info(`[bullmq] ${entry.name} worker ready`);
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
    console.error(`[bullmq] ${entry.name} worker error: ${normalizeErrorMessage(error)}`);
  });
}
