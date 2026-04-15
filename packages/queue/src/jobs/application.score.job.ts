import type { Job } from "bullmq";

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
