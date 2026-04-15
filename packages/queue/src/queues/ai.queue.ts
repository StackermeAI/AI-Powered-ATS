import { Queue, type JobsOptions } from "bullmq";

import { createQueueOptions } from "../connection/redis";
import {
  APPLICATION_SCORE_JOB_NAME,
  type ApplicationScoreJobData,
} from "../jobs/application.score.job";
import {
  INTERVIEW_GENERATE_JOB_NAME,
  type InterviewGenerateJobData,
} from "../jobs/interview.generate.job";

export const AI_TASK_QUEUE_NAME = "ai-tasks";
export const AI_EMBEDDING_QUEUE_NAME = "ai-embeddings";
export const EMBEDDING_JOB_NAME = "embedding.create";

export type EmbeddingJobData = {
  entityId: string;
  entityType: "candidate" | "job" | "resume";
  content: string;
};

export function createAiTaskQueue() {
  return new Queue<ApplicationScoreJobData | InterviewGenerateJobData>(
    AI_TASK_QUEUE_NAME,
    createQueueOptions(),
  );
}

export function createEmbeddingQueue() {
  return new Queue<EmbeddingJobData>(AI_EMBEDDING_QUEUE_NAME, createQueueOptions());
}

export function addApplicationScoreJob(
  queue: Queue<ApplicationScoreJobData | InterviewGenerateJobData>,
  data: ApplicationScoreJobData,
  options?: JobsOptions,
) {
  return queue.add(APPLICATION_SCORE_JOB_NAME, data, options);
}

export function addInterviewGenerateJob(
  queue: Queue<ApplicationScoreJobData | InterviewGenerateJobData>,
  data: InterviewGenerateJobData,
  options?: JobsOptions,
) {
  return queue.add(INTERVIEW_GENERATE_JOB_NAME, data, options);
}

export function addEmbeddingJob(
  queue: Queue<EmbeddingJobData>,
  data: EmbeddingJobData,
  options?: JobsOptions,
) {
  return queue.add(EMBEDDING_JOB_NAME, data, options);
}
