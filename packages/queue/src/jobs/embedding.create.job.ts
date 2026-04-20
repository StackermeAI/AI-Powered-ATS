import type { Job } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import type { RegisteredJobDefinition } from "../registry";

export const EMBEDDING_JOB_NAME = "embedding.create";

export type EmbeddingJobData = {
  entityId: string;
  entityType: "candidate" | "job" | "resume";
  content: string;
};

export async function processEmbeddingJob(job: Job<EmbeddingJobData>) {
  return {
    entityId: job.data.entityId,
    entityType: job.data.entityType,
    processedAt: new Date().toISOString(),
    vectorStatus: "queued-for-embedding",
  };
}

export const embeddingCreateJob: RegisteredJobDefinition<EmbeddingJobData> = {
  name: EMBEDDING_JOB_NAME,
  queueName: QUEUE_NAMES.aiEmbeddings,
  process: processEmbeddingJob,
};
