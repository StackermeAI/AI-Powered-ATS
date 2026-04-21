"use client";

import { useEffect, useState } from "react";

import { apiClient, getApiBaseUrl } from "@/lib/api-client";
import { type NotificationFeed, type NotificationRecord } from "@/lib/notifications";

function resolveErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "We could not load notifications right now.";
}

function buildNotificationsUrl(limit = 12) {
  return `${getApiBaseUrl()}/notifications?limit=${limit}`;
}

export function useNotifications(accessToken: string | null, limit = 12) {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    async function loadNotifications() {
      if (!accessToken) {
        if (isActive) {
          setNotifications([]);
          setUnreadCount(0);
          setError("Sign in again to load notifications.");
          setIsLoading(false);
        }

        return;
      }

      setIsLoading(true);

      try {
        const feed = await apiClient<NotificationFeed>(buildNotificationsUrl(limit), {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        if (!isActive) {
          return;
        }

        setNotifications(feed.notifications);
        setUnreadCount(feed.unreadCount);
        setError(null);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setNotifications([]);
        setUnreadCount(0);
        setError(resolveErrorMessage(loadError));
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadNotifications();
    const intervalId = window.setInterval(() => {
      void loadNotifications();
    }, 45000);

    return () => {
      isActive = false;
      window.clearInterval(intervalId);
    };
  }, [accessToken, limit]);

  async function markNotificationAsRead(notificationId: string) {
    if (!accessToken) {
      return;
    }

    const updatedNotification = await apiClient<NotificationRecord>(
      `${getApiBaseUrl()}/notifications/${notificationId}/read`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      },
    );

    setNotifications((currentNotifications) =>
      currentNotifications.map((notification) =>
        notification.id === updatedNotification.id ? updatedNotification : notification,
      ),
    );
    setUnreadCount((currentUnreadCount) =>
      updatedNotification.readAt ? Math.max(0, currentUnreadCount - 1) : currentUnreadCount,
    );
  }

  async function markAllNotificationsAsRead() {
    if (!accessToken) {
      return;
    }

    const feed = await apiClient<NotificationFeed>(`${getApiBaseUrl()}/notifications/read-all`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    setNotifications(feed.notifications);
    setUnreadCount(feed.unreadCount);
    setError(null);
  }

  return {
    notifications,
    unreadCount,
    isLoading,
    error,
    markNotificationAsRead,
    markAllNotificationsAsRead,
  };
}
