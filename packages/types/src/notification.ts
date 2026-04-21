import type { UserRole } from "./user";

export const NOTIFICATION_TYPES = [
  "CANDIDATE_ADDED",
  "APPLICATION_STAGE_CHANGED",
  "APPLICATION_REVIEW_UPDATED",
  "NOTE_ADDED",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type NotificationActor = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
} | null;

export type NotificationRecord = {
  id: string;
  userId: string;
  organizationId: string;
  type: NotificationType;
  actor: NotificationActor;
  title: string;
  body: string;
  href: string;
  candidateId: string | null;
  applicationId: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationFeed = {
  notifications: NotificationRecord[];
  unreadCount: number;
};
