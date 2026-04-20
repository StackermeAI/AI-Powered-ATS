import type { Job } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import type { RegisteredJobDefinition } from "../registry";

export const RESUME_PARSE_JOB_NAME = "resume.parse";

export type ResumeParseJobData = {
  candidateId: string;
  resumeId: string;
  resumeText: string;
};

export async function processResumeParseJob(job: Job<ResumeParseJobData>) {
  return {
    candidateId: job.data.candidateId,
    resumeId: job.data.resumeId,
    extractedAt: new Date().toISOString(),
    preview: job.data.resumeText.slice(0, 200),
    status: "queued-for-ai-processing",
  };
}

export const resumeParseJob: RegisteredJobDefinition<ResumeParseJobData> = {
  name: RESUME_PARSE_JOB_NAME,
  queueName: QUEUE_NAMES.resumeProcessing,
  process: processResumeParseJob,
};
