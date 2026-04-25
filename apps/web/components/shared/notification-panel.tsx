"use client";

import Link from "next/link";

import {
  formatNotificationActor,
  formatNotificationRelativeTime,
  formatNotificationTypeLabel,
  type NotificationRecord,
} from "@/lib/notifications";

type NotificationPanelProps = {
  error: string | null;
  isLoading: boolean;
  notifications: NotificationRecord[];
  onClose: () => void;
  onMarkAllRead: () => void;
  onMarkRead: (notificationId: string) => void;
  unreadCount: number;
};

export function NotificationPanel({
  error,
  isLoading,
  notifications,
  onClose,
  onMarkAllRead,
  onMarkRead,
  unreadCount,
}: NotificationPanelProps) {
  return (
    <div className="ui-notification-panel" role="dialog" aria-label="Notifications">
      <div className="ui-notification-panel-header">
        <div>
          <strong>Notifications</strong>
          <span>{unreadCount} unread</span>
        </div>
        <button
          className="ui-button ui-button-secondary ui-button-sm"
          disabled={unreadCount === 0}
          onClick={onMarkAllRead}
          type="button"
        >
          <span>Mark all read</span>
        </button>
      </div>

      {isLoading ? (
        <div className="ui-notification-empty">
          <strong>Loading updates</strong>
          <span>Pulling the latest recruiter activity into your inbox.</span>
        </div>
      ) : error ? (
        <div className="ui-notification-empty is-danger">
          <strong>Notifications unavailable</strong>
          <span>{error}</span>
        </div>
      ) : notifications.length === 0 ? (
        <div className="ui-notification-empty">
          <strong>No notifications yet</strong>
          <span>Hiring activity will appear here as the workspace changes.</span>
        </div>
      ) : (
        <div className="ui-notification-list">
          {notifications.map((notification) => (
            <Link
              className={`ui-notification-card${notification.readAt ? "" : " is-unread"}`}
              href={notification.href}
              key={notification.id}
              onClick={() => {
                if (!notification.readAt) {
                  onMarkRead(notification.id);
                }

                onClose();
              }}
            >
              <span className="ui-notification-type">
                {formatNotificationTypeLabel(notification.type)}
              </span>
              <strong>{notification.title}</strong>
              <p>{notification.body}</p>
              <span className="ui-notification-meta">
                {formatNotificationActor(notification.actor)} ·{" "}
                {formatNotificationRelativeTime(notification.createdAt)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

