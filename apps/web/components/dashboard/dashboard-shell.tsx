"use client";

import Link from "next/link";
import {
  Bell,
  BriefcaseBusiness,
  CreditCard,
  Kanban,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useNotifications } from "@/hooks/useNotifications";
import { NotificationPanel } from "@/components/shared";
import { useAuthContext } from "../shared/auth-provider";

const recruiterNav: Array<{
  href: string;
  icon: LucideIcon;
  title: string;
  description: string;
}> = [
  { href: "/dashboard", icon: LayoutDashboard, title: "Overview", description: "Activity and pace" },
  { href: "/dashboard/jobs", icon: BriefcaseBusiness, title: "Jobs", description: "Open roles and publishing" },
  { href: "/dashboard/candidates", icon: Users, title: "Candidates", description: "Profiles and intake" },
  { href: "/dashboard/applications", icon: Kanban, title: "Applications", description: "Pipeline and stages" },
  { href: "/dashboard/billing", icon: CreditCard, title: "Billing", description: "Plan, usage, and portal" },
  { href: "/dashboard/settings", icon: Settings, title: "Settings", description: "Org and team controls" },
];

const pageTitles: Record<string, { title: string; description: string }> = {
  "/dashboard": {
    title: "Dashboard",
    description: "Pipeline health, focus roles, and candidate activity.",
  },
  "/dashboard/jobs": {
    title: "Jobs",
    description: "Open roles, publishing status, and candidate volume.",
  },
  "/dashboard/candidates": {
    title: "Candidates",
    description: "Profiles, resumes, stages, and review status.",
  },
  "/dashboard/applications": {
    title: "Applications",
    description: "Stage movement, AI scores, and recruiter ratings.",
  },
  "/dashboard/billing": {
    title: "Billing",
    description: "Plan status, usage limits, and billing access.",
  },
  "/dashboard/settings": {
    title: "Settings",
    description: "Organization, roles, invitations, and workspace settings.",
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

          {/* {user ? (
            <div className="dashboard-user">
              <strong>{user.name}</strong>
              <span>
                {user.role.toLowerCase()} at {user.organizationName}
              </span>
            </div>
          ) : null} */}

          <nav aria-label="Recruiter navigation" className="dashboard-nav">
            {recruiterNav.map((item) => {
              const isActive = isRouteActive(pathname, item.href);
              const Icon = item.icon;

              return (
                <Link
                  className={`dashboard-nav-link${isActive ? " is-active" : ""}`}
                  href={item.href}
                  key={item.href}
                >
                  <span className="dashboard-nav-icon">
                    <Icon aria-hidden="true" size={18} strokeWidth={2} />
                  </span>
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
            onClick={async () => {
              await signOut();
              router.push("/login");
            }}
            type="button"
          >
            <LogOut aria-hidden="true" size={16} strokeWidth={2} />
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
                <span className="dashboard-notifications-icon">
                  <Bell aria-hidden="true" size={16} strokeWidth={2} />
                </span>
                <span>Notifications</span>
                <strong>{unreadCount}</strong>
              </button>

              {isNotificationsOpen ? (
                <NotificationPanel
                  error={notificationsError}
                  isLoading={isNotificationsLoading}
                  notifications={notifications}
                  onClose={() => setIsNotificationsOpen(false)}
                  onMarkAllRead={() => {
                    void markAllNotificationsAsRead();
                  }}
                  onMarkRead={(notificationId) => {
                    void markNotificationAsRead(notificationId);
                  }}
                  unreadCount={unreadCount}
                />
              ) : null}
            </div>
            <div className="dashboard-chip">
              <span>Role</span>
              <strong>{user?.role ?? "Recruiter"}</strong>
            </div>
            <div className="dashboard-chip">
              <span>Org</span>
              <strong>{user?.organizationName ?? "Your organization"}</strong>
            </div>
          </div>
        </header>
        <section>{children}</section>
      </main>
    </div>
  );
}
