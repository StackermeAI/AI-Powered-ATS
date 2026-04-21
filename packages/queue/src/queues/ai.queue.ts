import { Queue, type JobsOptions } from "bullmq";

import { mergeRetryPolicy, retryPolicies } from "../config/retry-policy";
import { createQueueOptions } from "../connection/redis";
import { QUEUE_NAMES } from "../constants";
import {
  APPLICATION_SCORE_JOB_NAME,
  type ApplicationScoreJobData,
} from "../jobs/application.score.job";
import { EMBEDDING_JOB_NAME, type EmbeddingJobData } from "../jobs/embedding.create.job";
import {
  INTERVIEW_GENERATE_JOB_NAME,
  type InterviewGenerateJobData,
} from "../jobs/interview.generate.job";

export const AI_TASK_QUEUE_NAME = QUEUE_NAMES.aiTasks;
export const AI_EMBEDDING_QUEUE_NAME = QUEUE_NAMES.aiEmbeddings;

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
  return queue.add(
    APPLICATION_SCORE_JOB_NAME,
    data,
    mergeRetryPolicy(retryPolicies.applicationScore, options),
  );
}

export function addInterviewGenerateJob(
  queue: Queue<ApplicationScoreJobData | InterviewGenerateJobData>,
  data: InterviewGenerateJobData,
  options?: JobsOptions,
) {
  return queue.add(
    INTERVIEW_GENERATE_JOB_NAME,
    data,
    mergeRetryPolicy(retryPolicies.interviewGenerate, options),
  );
}

export function addEmbeddingJob(
  queue: Queue<EmbeddingJobData>,
  data: EmbeddingJobData,
  options?: JobsOptions,
) {
  return queue.add(
    EMBEDDING_JOB_NAME,
    data,
    mergeRetryPolicy(retryPolicies.embeddingCreate, options),
  );
}
