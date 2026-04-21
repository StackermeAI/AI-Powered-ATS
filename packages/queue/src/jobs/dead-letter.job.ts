import { QUEUE_NAMES } from "../constants";
import type { RegisteredJobDefinition } from "../registry";

export const DEAD_LETTER_JOB_NAME = "dead-letter.store";

export type DeadLetterJobData = {
  attemptsMade: number;
  deadLetteredAt: string;
  failedAt: string | null;
  failureReason: string;
  jobId: string;
  jobMetadata: {
    entityId: string | null;
    entityType: string | null;
    operation: string;
    parentJobId: string | null;
    queuedAt: string;
    requestedBy: string | null;
    source: string;
    trigger: string | null;
  } | null;
  jobName: string;
  jobStatus: {
    completedAt: string | null;
    failedAt: string | null;
    lastError: string | null;
    lastEventAt: string;
    progressPercent: number | null;
    queueName: string;
    startedAt: string | null;
    status: string;
  } | null;
  originalData: Record<string, unknown>;
  originalQueueName: string;
  retryLimit: number;
};

export const deadLetterJob: RegisteredJobDefinition<DeadLetterJobData, DeadLetterJobData> = {
  name: DEAD_LETTER_JOB_NAME,
  queueName: QUEUE_NAMES.deadLetter,
  process: async () => {
    throw new Error("Dead-letter jobs are archival records and must not be processed.");
  },
};
