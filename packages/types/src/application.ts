import type { Candidate } from "./candidate";
import type { Job } from "./job";

export const APPLICATION_STATUSES = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "HIRED",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type InterviewStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";

export type Application = {
  id: string;
  jobId: string;
  candidateId: string;
  status: ApplicationStatus;
  score: number | null;
  source: string | null;
  appliedAt: string;
  updatedAt: string;
};

export type ApplicationDetail = Application & {
  candidate: Candidate;
  job: Job;
};

export type Interview = {
  id: string;
  applicationId: string;
  status: InterviewStatus;
  scheduledAt: string;
  feedback: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Note = {
  id: string;
  content: string;
  authorId: string;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ApplyToJobInput = {
  jobId: string;
  candidateId: string;
  source?: string | null;
  score?: number | null;
};

export type ListApplicationsInput = {
  status?: ApplicationStatus;
  jobId?: string;
  candidateId?: string;
};
