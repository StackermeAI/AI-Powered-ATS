import type { Job } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import type { BackgroundJobData } from "./job-metadata";
import type { RegisteredJobDefinition } from "../registry";

export const INTERVIEW_GENERATE_JOB_NAME = "interview.generate";

export type InterviewGenerateJobData = BackgroundJobData & {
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

export const interviewGenerateJob: RegisteredJobDefinition<InterviewGenerateJobData> = {
  name: INTERVIEW_GENERATE_JOB_NAME,
  queueName: QUEUE_NAMES.aiTasks,
  process: processInterviewGenerateJob,
};
