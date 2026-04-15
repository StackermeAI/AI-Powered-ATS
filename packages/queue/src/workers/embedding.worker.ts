import { Worker, type Job } from "bullmq";

import { createWorkerOptions } from "../connection/redis";
import { AI_EMBEDDING_QUEUE_NAME, EMBEDDING_JOB_NAME, type EmbeddingJobData } from "../queues/ai.queue";

async function processEmbeddingJob(job: Job<EmbeddingJobData>) {
  if (job.name !== EMBEDDING_JOB_NAME) {
    throw new Error(`Unsupported embedding job: ${job.name}`);
  }

  return {
    entityId: job.data.entityId,
    entityType: job.data.entityType,
    processedAt: new Date().toISOString(),
    vectorStatus: "queued-for-embedding",
  };
}

export function createEmbeddingWorker() {
  return new Worker(AI_EMBEDDING_QUEUE_NAME, processEmbeddingJob, createWorkerOptions());
}

if (require.main === module) {
  createEmbeddingWorker();
}
