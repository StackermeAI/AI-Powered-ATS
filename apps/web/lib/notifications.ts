import type {
  NotificationActor,
  NotificationFeed,
  NotificationRecord,
  NotificationType,
} from "../../../packages/types/src/notification";

export type { NotificationActor, NotificationFeed, NotificationRecord, NotificationType };

const notificationDateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function formatNotificationDate(timestamp: string) {
  return notificationDateFormatter.format(new Date(timestamp));
}

export function formatNotificationRelativeTime(timestamp: string) {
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

  return formatNotificationDate(timestamp);
}

export function formatNotificationActor(actor: NotificationActor) {
  if (!actor) {
    return "System";
  }

  return actor.name ?? actor.email;
}

export function formatNotificationTypeLabel(type: NotificationType) {
  switch (type) {
    case "CANDIDATE_ADDED":
      return "Candidate";
    case "APPLICATION_STAGE_CHANGED":
      return "Stage";
    case "APPLICATION_REVIEW_UPDATED":
      return "Review";
    case "NOTE_ADDED":
      return "Note";
  }
}
