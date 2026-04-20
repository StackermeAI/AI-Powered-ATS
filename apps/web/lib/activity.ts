import type {
  ActivityActor,
  ActivityLog,
  ActivityLogVisibility,
  ListActivityLogsInput,
} from "../../../packages/types/src/activity";

import { formatApplicationStatus } from "./applications";

export type { ActivityActor, ActivityLog, ActivityLogVisibility, ListActivityLogsInput };

const activityDateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatActivityDate(timestamp: string) {
  return activityDateFormatter.format(new Date(timestamp));
}

export function formatActivityRelativeTime(timestamp: string) {
  const deltaMs = Date.now() - new Date(timestamp).getTime();
  const minutes = Math.floor(deltaMs / (1000 * 60));

  if (minutes < 1) {
    return "just now";
  }

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days}d ago`;
  }

  return formatActivityDate(timestamp);
}

export function formatActivityHeadline(activity: ActivityLog) {
  switch (activity.type) {
    case "CANDIDATE_ADDED":
      return "Candidate added";
    case "APPLICATION_STAGE_CHANGED":
      if (activity.metadata.fromStatus === activity.metadata.toStatus) {
        return `Entered ${formatApplicationStatus(activity.metadata.toStatus)}`;
      }

      return `Stage changed to ${formatApplicationStatus(activity.metadata.toStatus)}`;
    case "APPLICATION_REVIEW_UPDATED":
      return "Recruiter review updated";
    case "NOTE_ADDED":
      return activity.metadata.scope === "APPLICATION" ? "Application note added" : "Candidate note added";
  }
}

export function formatActivityDescription(activity: ActivityLog) {
  switch (activity.type) {
    case "CANDIDATE_ADDED":
      return `${activity.metadata.candidateName} (${activity.metadata.candidateEmail}) was added to the recruiter workspace.`;
    case "APPLICATION_STAGE_CHANGED":
      if (activity.metadata.fromStatus === activity.metadata.toStatus) {
        return `${activity.metadata.candidateName} entered ${formatApplicationStatus(activity.metadata.toStatus)} for ${activity.metadata.jobTitle}.`;
      }

      return `${activity.metadata.candidateName} moved from ${formatApplicationStatus(activity.metadata.fromStatus)} to ${formatApplicationStatus(activity.metadata.toStatus)} for ${activity.metadata.jobTitle}.`;
    case "APPLICATION_REVIEW_UPDATED":
      return `${activity.metadata.candidateName} was given ${activity.metadata.recruiterRating === null ? "no manual recruiter score" : `${activity.metadata.recruiterRating}/5`} for ${activity.metadata.jobTitle}${activity.metadata.hasEvaluationNotes ? ", with evaluation notes saved." : "."}`;
    case "NOTE_ADDED":
      return activity.metadata.notePreview;
  }
}

export function formatActivityActor(actor: ActivityActor) {
  if (!actor) {
    return "System";
  }

  return actor.name ?? actor.email;
}

export function formatActivityVisibility(visibility: ActivityLogVisibility) {
  if (visibility === "RECRUITER_VISIBLE") {
    return "Recruiter visible";
  }

  return "Visible";
}
