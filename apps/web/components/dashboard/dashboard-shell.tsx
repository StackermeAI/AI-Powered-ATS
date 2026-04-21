"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { useNotifications } from "@/hooks/useNotifications";
import {
  formatNotificationActor,
  formatNotificationRelativeTime,
  formatNotificationTypeLabel,
} from "@/lib/notifications";
import { useAuthContext } from "../shared/auth-provider";

const recruiterNav = [
  { href: "/dashboard", icon: "A", title: "Overview", description: "Activity and pace" },
  { href: "/dashboard/jobs", icon: "J", title: "Jobs", description: "Open roles and publishing" },
  { href: "/dashboard/candidates", icon: "C", title: "Candidates", description: "Profiles and intake" },
  { href: "/dashboard/applications", icon: "P", title: "Applications", description: "Pipeline and stages" },
  { href: "/dashboard/interviews", icon: "I", title: "Interviews", description: "Scheduling and loops" },
  { href: "/dashboard/analytics", icon: "R", title: "Reports", description: "Signals and trends" },
];

const pageTitles: Record<string, { title: string; description: string }> = {
  "/dashboard": {
    title: "Recruiter Dashboard",
    description: "Track pipeline health, focus roles, and candidate momentum from one shell.",
  },
  "/dashboard/jobs": {
    title: "Jobs Workspace",
    description: "Create, publish, and manage open roles without losing recruiter context.",
  },
  "/dashboard/candidates": {
    title: "Candidate Desk",
    description: "Keep candidate flow, sourcing quality, and review urgency close together.",
  },
  "/dashboard/applications": {
    title: "Applications Pipeline",
    description: "Monitor stage movement and keep the hiring story visible from first apply to final decision.",
  },
  "/dashboard/interviews": {
    title: "Interview Coordination",
    description: "See schedule pressure, loops, and debrief follow-through from one place.",
  },
  "/dashboard/analytics": {
    title: "Hiring Analytics",
    description: "Read funnel health and recruiter performance without leaving the protected shell.",
  },
};

function isRouteActive(pathname: string, href: string) {
  if (href === "/dashboard") {
    return pathname === href;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

function getPageMeta(pathname: string) {
  if (pageTitles[pathname]) {
    return pageTitles[pathname];
  }

  const matchedEntry = Object.entries(pageTitles).find(([route]) => {
    if (route === "/dashboard") {
      return false;
    }

    return pathname.startsWith(`${route}/`);
  });

  return matchedEntry?.[1] ?? pageTitles["/dashboard"];
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { accessToken, signOut, user } = useAuthContext();
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const {
    notifications,
    unreadCount,
    isLoading: isNotificationsLoading,
    error: notificationsError,
    markAllNotificationsAsRead,
    markNotificationAsRead,
  } = useNotifications(accessToken);

  const pageMeta = getPageMeta(pathname);

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar">
        <div>
          <div className="dashboard-logo">
            <div className="dashboard-logo-mark">AI</div>
            <div className="dashboard-logo-copy">
              <strong>AI Powered ATS</strong>
              <span>Recruiter command shell</span>
            </div>
          </div>

          {user ? (
            <div className="dashboard-user">
              <strong>{user.name}</strong>
              <span>
                {user.role.toLowerCase()} at {user.organizationName}
              </span>
            </div>
          ) : null}

          <nav aria-label="Recruiter navigation" className="dashboard-nav">
            {recruiterNav.map((item) => {
              const isActive = isRouteActive(pathname, item.href);

              return (
                <Link
                  className={`dashboard-nav-link${isActive ? " is-active" : ""}`}
                  href={item.href}
                  key={item.href}
                >
                  <span className="dashboard-nav-icon">{item.icon}</span>
                  <span className="dashboard-nav-copy">
                    <strong>{item.title}</strong>
                    <span>{item.description}</span>
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="dashboard-sidebar-footer">
          <div className="dashboard-status-card">
            <span>Workspace mode</span>
            <strong>Protected recruiter pages</strong>
          </div>
          <button
            className="auth-link-button dashboard-signout"
            onClick={() => {
              signOut();
              router.push("/login");
            }}
            type="button"
          >
            Sign out
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div className="dashboard-header-copy">
            <h1>{pageMeta.title}</h1>
            <p>{pageMeta.description}</p>
          </div>
          <div className="dashboard-header-meta">
            <div className="dashboard-notifications-shell">
              <button
                aria-expanded={isNotificationsOpen}
                className={`dashboard-notifications-trigger${unreadCount > 0 ? " has-unread" : ""}`}
                onClick={() => setIsNotificationsOpen((currentValue) => !currentValue)}
                type="button"
              >
                <span className="dashboard-notifications-icon">N</span>
                <span>Notifications</span>
                <strong>{unreadCount}</strong>
              </button>

              {isNotificationsOpen ? (
                <div className="dashboard-notifications-panel">
                  <div className="dashboard-notifications-panel-header">
                    <div>
                      <strong>Inbox</strong>
                      <span>{unreadCount} unread</span>
                    </div>
                    <button
                      className="dashboard-notifications-action"
                      disabled={unreadCount === 0}
                      onClick={() => {
                        void markAllNotificationsAsRead();
                      }}
                      type="button"
                    >
                      Mark all read
                    </button>
                  </div>

                  {isNotificationsLoading ? (
                    <div className="dashboard-notifications-empty">
                      <strong>Loading notifications</strong>
                      <span>Pulling the latest recruiter events into your inbox.</span>
                    </div>
                  ) : notificationsError ? (
                    <div className="dashboard-notifications-empty">
                      <strong>Notifications unavailable</strong>
                      <span>{notificationsError}</span>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="dashboard-notifications-empty">
                      <strong>No notifications yet</strong>
                      <span>Event-driven updates will start appearing here as hiring activity happens.</span>
                    </div>
                  ) : (
                    <div className="dashboard-notifications-list">
                      {notifications.map((notification) => (
                        <Link
                          className={`dashboard-notification-card${notification.readAt ? "" : " is-unread"}`}
                          href={notification.href}
                          key={notification.id}
                          onClick={() => {
                            if (!notification.readAt) {
                              void markNotificationAsRead(notification.id);
                            }

                            setIsNotificationsOpen(false);
                          }}
                        >
                          <div className="dashboard-notification-card-top">
                            <span className="dashboard-notification-type">
                              {formatNotificationTypeLabel(notification.type)}
                            </span>
                            <span className="dashboard-notification-time">
                              {formatNotificationRelativeTime(notification.createdAt)}
                            </span>
                          </div>
                          <strong>{notification.title}</strong>
                          <p>{notification.body}</p>
                          <span className="dashboard-notification-actor">
                            {formatNotificationActor(notification.actor)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </div>
            <div className="dashboard-chip">
              <span>Role</span>
              <strong>{user?.role ?? "Recruiter"}</strong>
            </div>
            <div className="dashboard-chip">
              <span>Org</span>
              <strong>{user?.organizationName ?? "StackHire Labs"}</strong>
            </div>
          </div>
        </header>
        <section>{children}</section>
      </main>
    </div>
  );
}
