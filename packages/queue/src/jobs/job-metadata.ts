import type { Job } from "bullmq";

import type { QueueName } from "../constants";

export type BackgroundJobSource = "api" | "scheduler" | "worker";
export type BackgroundJobLifecycleStatus = "queued" | "active" | "completed" | "failed";

export type BackgroundJobMetadata = {
  entityId: string | null;
  entityType: string | null;
  operation: string;
  parentJobId: string | null;
  queuedAt: string;
  requestedBy: string | null;
  source: BackgroundJobSource;
  trigger: string | null;
};

export type BackgroundJobStatusMetadata = {
  attemptsMade: number;
  completedAt: string | null;
  failedAt: string | null;
  lastError: string | null;
  lastEventAt: string;
  progressPercent: number | null;
  queueName: QueueName;
  startedAt: string | null;
  status: BackgroundJobLifecycleStatus;
};

export type BackgroundJobData = {
  jobMetadata?: BackgroundJobMetadata;
  jobStatus?: BackgroundJobStatusMetadata;
};

type PrepareBackgroundJobDataInput = {
  entityId?: string | null;
  entityType?: string | null;
  operation: string;
  parentJobId?: string | null;
  queueName: QueueName;
  queuedAt?: string;
  requestedBy?: string | null;
  source: BackgroundJobSource;
  trigger?: string | null;
};

type BuildBackgroundJobStatusMetadataInput = {
  attemptsMade?: number;
  completedAt?: string | null;
  existing?: BackgroundJobStatusMetadata | null;
  failedAt?: string | null;
  lastError?: string | null;
  lastEventAt?: string;
  progressPercent?: number | null;
  queueName: QueueName;
  startedAt?: string | null;
  status: BackgroundJobLifecycleStatus;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeOptionalString(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function normalizeSource(value: unknown): BackgroundJobSource | null {
  return value === "api" || value === "scheduler" || value === "worker" ? value : null;
}

function normalizeStatus(value: unknown): BackgroundJobLifecycleStatus | null {
  return value === "queued" || value === "active" || value === "completed" || value === "failed"
    ? value
    : null;
}

function normalizeOptionalTimestamp(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function normalizeAttemptsMade(value: unknown) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : 0;
}

function normalizeQueueName(value: unknown): QueueName | null {
  return typeof value === "string" && value.trim().length > 0 ? (value as QueueName) : null;
}

export function extractBackgroundJobMetadata(data: unknown): BackgroundJobMetadata | null {
  if (!isRecord(data) || !isRecord(data.jobMetadata)) {
    return null;
  }

  const source = normalizeSource(data.jobMetadata.source);
  const operation = normalizeOptionalString(data.jobMetadata.operation);
  const queuedAt = normalizeOptionalString(data.jobMetadata.queuedAt);

  if (!source || !operation || !queuedAt) {
    return null;
  }

  return {
    entityId: normalizeOptionalString(data.jobMetadata.entityId),
    entityType: normalizeOptionalString(data.jobMetadata.entityType),
    operation,
    parentJobId: normalizeOptionalString(data.jobMetadata.parentJobId),
    queuedAt,
    requestedBy: normalizeOptionalString(data.jobMetadata.requestedBy),
    source,
    trigger: normalizeOptionalString(data.jobMetadata.trigger),
  };
}

export function extractBackgroundJobStatusMetadata(data: unknown): BackgroundJobStatusMetadata | null {
  if (!isRecord(data) || !isRecord(data.jobStatus)) {
    return null;
  }

  const queueName = normalizeQueueName(data.jobStatus.queueName);
  const status = normalizeStatus(data.jobStatus.status);
  const lastEventAt = normalizeOptionalString(data.jobStatus.lastEventAt);

  if (!queueName || !status || !lastEventAt) {
    return null;
  }

  return {
    attemptsMade: normalizeAttemptsMade(data.jobStatus.attemptsMade),
    completedAt: normalizeOptionalTimestamp(data.jobStatus.completedAt),
    failedAt: normalizeOptionalTimestamp(data.jobStatus.failedAt),
    lastError: normalizeOptionalString(data.jobStatus.lastError),
    lastEventAt,
    progressPercent:
      typeof data.jobStatus.progressPercent === "number" && Number.isFinite(data.jobStatus.progressPercent)
        ? data.jobStatus.progressPercent
        : null,
    queueName,
    startedAt: normalizeOptionalTimestamp(data.jobStatus.startedAt),
    status,
  };
}

export function buildBackgroundJobStatusMetadata(
  input: BuildBackgroundJobStatusMetadataInput,
): BackgroundJobStatusMetadata {
  const timestamp = input.lastEventAt ?? new Date().toISOString();
  const existing = input.existing ?? null;

  return {
    attemptsMade: input.attemptsMade ?? existing?.attemptsMade ?? 0,
    completedAt: input.completedAt ?? existing?.completedAt ?? null,
    failedAt: input.failedAt ?? existing?.failedAt ?? null,
    lastError: input.lastError ?? existing?.lastError ?? null,
    lastEventAt: timestamp,
    progressPercent: input.progressPercent ?? existing?.progressPercent ?? null,
    queueName: input.queueName,
    startedAt: input.startedAt ?? existing?.startedAt ?? null,
    status: input.status,
  };
}

function buildQueuedBackgroundJobMetadata(input: PrepareBackgroundJobDataInput): BackgroundJobMetadata {
  return {
    entityId: input.entityId ?? null,
    entityType: input.entityType ?? null,
    operation: input.operation,
    parentJobId: input.parentJobId ?? null,
    queuedAt: input.queuedAt ?? new Date().toISOString(),
    requestedBy: input.requestedBy ?? null,
    source: input.source,
    trigger: input.trigger ?? null,
  };
}

export function prepareBackgroundJobData<T extends Record<string, unknown>>(
  data: T,
  input: PrepareBackgroundJobDataInput,
): T & BackgroundJobData {
  const existingMetadata = extractBackgroundJobMetadata(data);
  const queuedMetadata = existingMetadata ?? buildQueuedBackgroundJobMetadata(input);
  const existingStatus = extractBackgroundJobStatusMetadata(data);
  const queuedStatus = existingStatus ?? buildBackgroundJobStatusMetadata({
    lastEventAt: queuedMetadata.queuedAt,
    progressPercent: 0,
    queueName: input.queueName,
    status: "queued",
  });

  return {
    ...data,
    jobMetadata: queuedMetadata,
    jobStatus: queuedStatus,
  };
}

export function withBackgroundJobStatus<T extends Record<string, unknown>>(
  data: T,
  jobStatus: BackgroundJobStatusMetadata,
): T & BackgroundJobData {
  const existingMetadata = extractBackgroundJobMetadata(data);

  return {
    ...data,
    ...(existingMetadata ? { jobMetadata: existingMetadata } : {}),
    jobStatus,
  };
}

export function extractProgressPercent(job: Pick<Job, "progress">, fallback?: number | null) {
  if (typeof job.progress === "number" && Number.isFinite(job.progress)) {
    return Math.max(0, Math.min(100, job.progress));
  }

  if (isRecord(job.progress) && typeof job.progress.percent === "number" && Number.isFinite(job.progress.percent)) {
    return Math.max(0, Math.min(100, job.progress.percent));
  }

  return fallback ?? null;
}
