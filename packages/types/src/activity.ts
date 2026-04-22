import type { ApplicationStatus } from "./application";
import type { UserRole } from "./user";

export const ACTIVITY_LOG_TYPES = [
  "CANDIDATE_ADDED",
  "APPLICATION_STAGE_CHANGED",
  "APPLICATION_REVIEW_UPDATED",
  "NOTE_ADDED",
  "JOB_CREATED",
  "JOB_UPDATED",
  "JOB_STATUS_CHANGED",
  "ORGANIZATION_MEMBER_INVITED",
  "USER_UPDATED",
] as const;

export type ActivityLogType = (typeof ACTIVITY_LOG_TYPES)[number];

export const ACTIVITY_LOG_VISIBILITIES = ["RECRUITER_VISIBLE", "ADMIN_VISIBLE"] as const;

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

export type JobCreatedActivityLog = {
  id: string;
  type: "JOB_CREATED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    jobId: string;
    jobTitle: string;
    status: "DRAFT" | "PUBLISHED" | "CLOSED";
  };
};

export type JobUpdatedActivityLog = {
  id: string;
  type: "JOB_UPDATED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    jobId: string;
    jobTitle: string;
    changedFields: string[];
  };
};

export type JobStatusChangedActivityLog = {
  id: string;
  type: "JOB_STATUS_CHANGED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    jobId: string;
    jobTitle: string;
    fromStatus: "DRAFT" | "PUBLISHED" | "CLOSED";
    toStatus: "DRAFT" | "PUBLISHED" | "CLOSED";
  };
};

export type OrganizationMemberInvitedActivityLog = {
  id: string;
  type: "ORGANIZATION_MEMBER_INVITED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    memberId: string;
    memberEmail: string;
    memberName: string | null;
    role: UserRole;
  };
};

export type UserUpdatedActivityLog = {
  id: string;
  type: "USER_UPDATED";
  visibility: ActivityLogVisibility;
  actor: ActivityActor;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  metadata: {
    targetUserId: string;
    targetUserEmail: string;
    targetUserName: string | null;
    changedFields: string[];
    previousRole: UserRole | null;
    nextRole: UserRole | null;
  };
};

export type ActivityLog =
  | CandidateAddedActivityLog
  | ApplicationStageChangedActivityLog
  | ApplicationReviewUpdatedActivityLog
  | NoteAddedActivityLog
  | JobCreatedActivityLog
  | JobUpdatedActivityLog
  | JobStatusChangedActivityLog
  | OrganizationMemberInvitedActivityLog
  | UserUpdatedActivityLog;

export type ListActivityLogsInput = {
  candidateId?: string;
  applicationId?: string;
};

export type ListOrganizationActivityLogsInput = {
  actorId?: string;
  type?: ActivityLogType | ActivityLogType[];
  limit?: number;
};
