import type { InterviewPlan } from "./ai";
import type { CandidateProfile } from "./candidate";
import type { Job } from "./job";
import type { UserRole } from "./user";

export const APPLICATION_STATUSES = [
  "APPLIED",
  "SCREENING",
  "INTERVIEW",
  "OFFER",
  "REJECTED",
  "HIRED",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export type ApplicationStage = ApplicationStatus;

export type ApplicationStageDefinition = {
  key: ApplicationStage;
  label: string;
  order: number;
  terminal: boolean;
};

export type ApplicationStageTransitionMap = Record<
  ApplicationStage,
  readonly ApplicationStage[]
>;

export const TERMINAL_APPLICATION_STAGES = ["HIRED", "REJECTED"] as const;

export const DEFAULT_APPLICATION_PIPELINE: ApplicationStageDefinition[] = [
  { key: "APPLIED", label: "Applied", order: 1, terminal: false },
  { key: "SCREENING", label: "Screening", order: 2, terminal: false },
  { key: "INTERVIEW", label: "Interview", order: 3, terminal: false },
  { key: "OFFER", label: "Offer", order: 4, terminal: false },
  { key: "HIRED", label: "Hired", order: 5, terminal: true },
  { key: "REJECTED", label: "Rejected", order: 6, terminal: true },
];

export const APPLICATION_STAGE_TRANSITIONS: ApplicationStageTransitionMap = {
  APPLIED: ["SCREENING", "REJECTED"],
  SCREENING: ["APPLIED", "INTERVIEW", "REJECTED"],
  INTERVIEW: ["SCREENING", "OFFER", "REJECTED"],
  OFFER: ["INTERVIEW", "HIRED", "REJECTED"],
  HIRED: [],
  REJECTED: [],
};

export function getAllowedApplicationStageTransitions(stage: ApplicationStage) {
  return APPLICATION_STAGE_TRANSITIONS[stage];
}

export function canTransitionApplicationStage(
  fromStage: ApplicationStage,
  toStage: ApplicationStage,
) {
  if (fromStage === toStage) {
    return true;
  }

  return APPLICATION_STAGE_TRANSITIONS[fromStage].includes(toStage);
}

export type InterviewStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";

export type Application = {
  id: string;
  jobId: string;
  candidateId: string;
  status: ApplicationStatus;
  recruiterRating: number | null;
  recruiterEvaluationNotes: string | null;
  score: number | null;
  semanticScore: number | null;
  hybridScore: number | null;
  scoreRecommendation: string | null;
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  gaps: string[];
  recommendationSummary: string | null;
  recruiterSummary: string | null;
  interviewKit: InterviewPlan | null;
  source: string | null;
  appliedAt: string;
  updatedAt: string;
};

export type ApplicationDetail = Application & {
  candidate: CandidateProfile;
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
  parentId: string | null;
  isInternal: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NoteAuthor = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
};

export type NoteDetail = Note & {
  author: NoteAuthor;
  replies: NoteReply[];
};

export type NoteReply = Note & {
  author: NoteAuthor;
};

export type CreateNoteInput = {
  content: string;
  candidateId?: string | null;
  applicationId?: string | null;
  parentId?: string | null;
  isInternal?: boolean;
};

export type ListNotesInput = {
  candidateId?: string;
  applicationId?: string;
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
  ranking?: "updated" | "semantic" | "hybrid";
};

export type UpdateApplicationStageInput = {
  status: ApplicationStage;
};

export type UpdateApplicationReviewInput = {
  recruiterRating?: number | null;
  recruiterEvaluationNotes?: string | null;
};
