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
  user: DashboardUser;
};

export function getAccessToken() {
  return typeof window === "undefined" ? null : "cookie-session";
}

export function isAuthenticated() {
  return getAccessToken() !== null;
}
