import type { Job } from "bullmq";

export const INTERVIEW_GENERATE_JOB_NAME = "interview.generate";

export type InterviewGenerateJobData = {
  applicationId: string;
  candidateSummary: string;
  jobSummary: string;
};

export async function processInterviewGenerateJob(job: Job<InterviewGenerateJobData>) {
  return {
    applicationId: job.data.applicationId,
    generatedAt: new Date().toISOString(),
    status: "queued-for-interview-plan",
  };
}
