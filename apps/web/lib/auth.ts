"use client";

export type AuthRole = "ADMIN" | "RECRUITER" | "HIRING_MANAGER";

export type DashboardUser = {
  id: string;
  name: string;
  email: string;
  role: AuthRole;
  organizationId: string;
  organizationName: string;
};

export type DashboardSession = {
  accessToken: string;
  user: DashboardUser;
};

export const AUTH_STORAGE_KEY = "ats-dashboard-session";

export function readStoredSession() {
  if (typeof window === "undefined") {
    return null;
  }

  const storedValue = window.localStorage.getItem(AUTH_STORAGE_KEY);

  if (!storedValue) {
    return null;
  }

  try {
    const parsed = JSON.parse(storedValue) as Partial<DashboardSession>;

    if (
      typeof parsed.accessToken !== "string"
      || !parsed.user
      || typeof parsed.user.id !== "string"
      || typeof parsed.user.email !== "string"
      || typeof parsed.user.role !== "string"
      || typeof parsed.user.organizationId !== "string"
      || typeof parsed.user.organizationName !== "string"
    ) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }

    return {
      accessToken: parsed.accessToken,
      user: {
        id: parsed.user.id,
        name: typeof parsed.user.name === "string" && parsed.user.name.trim()
          ? parsed.user.name
          : parsed.user.email,
        email: parsed.user.email,
        role: parsed.user.role as AuthRole,
        organizationId: parsed.user.organizationId,
        organizationName: parsed.user.organizationName,
      },
    } satisfies DashboardSession;
  } catch {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function writeStoredSession(session: DashboardSession) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function getAccessToken() {
  return readStoredSession()?.accessToken ?? null;
}

export function isAuthenticated() {
  return getAccessToken() !== null;
}
