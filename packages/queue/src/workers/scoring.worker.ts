import { Worker, type Job } from "bullmq";

import { createWorkerOptions } from "../connection/redis";
import {
  APPLICATION_SCORE_JOB_NAME,
  type ApplicationScoreJobData,
  processApplicationScoreJob,
} from "../jobs/application.score.job";
import {
  INTERVIEW_GENERATE_JOB_NAME,
  type InterviewGenerateJobData,
  processInterviewGenerateJob,
} from "../jobs/interview.generate.job";
import { AI_TASK_QUEUE_NAME } from "../queues/ai.queue";

type AiTaskJobData = ApplicationScoreJobData | InterviewGenerateJobData;

async function processAiTaskJob(job: Job<AiTaskJobData>) {
  if (job.name === APPLICATION_SCORE_JOB_NAME) {
    return processApplicationScoreJob(job as Job<ApplicationScoreJobData>);
  }

  if (job.name === INTERVIEW_GENERATE_JOB_NAME) {
    return processInterviewGenerateJob(job as Job<InterviewGenerateJobData>);
  }

  throw new Error(`Unsupported AI task job: ${job.name}`);
}

export function createScoringWorker() {
  return new Worker(AI_TASK_QUEUE_NAME, processAiTaskJob, createWorkerOptions());
}

if (require.main === module) {
  createScoringWorker();
}
