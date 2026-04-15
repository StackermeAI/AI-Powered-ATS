import type { Job } from "bullmq";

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
