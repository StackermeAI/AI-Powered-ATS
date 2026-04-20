import type { Job } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import type { RegisteredJobDefinition } from "../registry";

export const APPLICATION_SCORE_JOB_NAME = "application.score";

export type ApplicationScoreJobData = {
  applicationId: string;
  candidateSummary: string;
  jobSummary: string;
};

export async function processApplicationScoreJob(job: Job<ApplicationScoreJobData>) {
  return {
    applicationId: job.data.applicationId,
    scoredAt: new Date().toISOString(),
    status: "queued-for-scoring",
  };
}

export const applicationScoreJob: RegisteredJobDefinition<ApplicationScoreJobData> = {
  name: APPLICATION_SCORE_JOB_NAME,
  queueName: QUEUE_NAMES.aiTasks,
  process: processApplicationScoreJob,
};
