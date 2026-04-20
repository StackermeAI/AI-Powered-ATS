import type { ApplicationStatus } from "./application";
import type { UserRole } from "./user";

export const ACTIVITY_LOG_TYPES = [
  "CANDIDATE_ADDED",
  "APPLICATION_STAGE_CHANGED",
  "APPLICATION_REVIEW_UPDATED",
  "NOTE_ADDED",
] as const;

export type ActivityLogType = (typeof ACTIVITY_LOG_TYPES)[number];

export const ACTIVITY_LOG_VISIBILITIES = ["RECRUITER_VISIBLE"] as const;

export type ActivityLogVisibility = (typeof ACTIVITY_LOG_VISIBILITIES)[number];

export type ActivityActor = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
} | null;

export type CandidateAddedActivityLog = {
  id: string;
  type: "CANDIDATE_ADDED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    candidateName: string;
    candidateEmail: string;
  };
};

export type ApplicationStageChangedActivityLog = {
  id: string;
  type: "APPLICATION_STAGE_CHANGED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    candidateName: string;
    jobTitle: string;
    fromStatus: ApplicationStatus;
    toStatus: ApplicationStatus;
  };
};

export type NoteAddedActivityLog = {
  id: string;
  type: "NOTE_ADDED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    notePreview: string;
    scope: "CANDIDATE" | "APPLICATION";
  };
};

export type ApplicationReviewUpdatedActivityLog = {
  id: string;
  type: "APPLICATION_REVIEW_UPDATED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    candidateName: string;
    jobTitle: string;
    recruiterRating: number | null;
    hasEvaluationNotes: boolean;
  };
};

export type ActivityLog =
  | CandidateAddedActivityLog
  | ApplicationStageChangedActivityLog
  | ApplicationReviewUpdatedActivityLog
  | NoteAddedActivityLog;

export type ListActivityLogsInput = {
  candidateId?: string;
  applicationId?: string;
};
