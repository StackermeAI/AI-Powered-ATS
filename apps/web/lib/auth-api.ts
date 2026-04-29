"use client";

import { type DashboardSession } from "@/lib/auth";
import { apiClient, getApiBaseUrl } from "@/lib/api-client";

type AuthApiResponse = {
  user: {
    id: string;
    name: string | null;
    email: string;
    role: DashboardSession["user"]["role"];
    organizationId: string;
  };
};

type OrganizationProfile = {
  id: string;
  name: string;
};

type RegisterApiResponse = AuthApiResponse & {
  onboarding: Array<{
    completed: boolean;
    id: string;
    label: string;
  }>;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  requiresEmailVerification: boolean;
  subscription: {
    plan: string;
    status: string;
    trialEndsAt: string | null;
  };
};

async function buildDashboardSession(response: AuthApiResponse) {
  const organization = await apiClient<OrganizationProfile>(`${getApiBaseUrl()}/organizations/me`, {
    method: "GET",
  });

  return {
    user: {
      id: response.user.id,
      name: response.user.name?.trim() || response.user.email,
      email: response.user.email,
      role: response.user.role,
      organizationId: response.user.organizationId,
      organizationName: organization.name,
    },
  } satisfies DashboardSession;
}

export async function loginWithPassword(input: {
  email: string;
  password: string;
}) {
  const response = await apiClient<AuthApiResponse>(`${getApiBaseUrl()}/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  return buildDashboardSession(response);
}

export async function getCurrentSession() {
  const response = await apiClient<AuthApiResponse>(`${getApiBaseUrl()}/auth/session`);

  return buildDashboardSession(response);
}

export async function logoutSession() {
  await apiClient<{ ok: true }>(`${getApiBaseUrl()}/auth/logout`, {
    method: "POST",
  });
}

export function listActiveSessions() {
  return apiClient<{
    sessions: Array<{
      id: string;
      createdAt: string;
      expiresAt: string;
    }>;
  }>(`${getApiBaseUrl()}/auth/sessions`);
}

export function revokeOtherSessions() {
  return apiClient<{ ok: true }>(`${getApiBaseUrl()}/auth/sessions/revoke-others`, {
    method: "POST",
  });
}

export async function registerAccount(input: {
  email: string;
  password: string;
  name: string;
  organizationName: string;
  organizationSlug?: string;
}) {
  return apiClient<RegisterApiResponse>(`${getApiBaseUrl()}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });
}

export function checkOrganizationSlugAvailability(slug: string) {
  const searchParams = new URLSearchParams({ slug });

  return apiClient<{
    available: boolean;
    reserved: boolean;
    slug: string;
    suggestion: string;
  }>(`${getApiBaseUrl()}/organizations/slug-availability?${searchParams.toString()}`);
}

export function requestPasswordReset(input: { email: string }) {
  return apiClient<{ ok: true }>(`${getApiBaseUrl()}/auth/password-reset/request`, {
    body: JSON.stringify(input),
    headers: {
      "Content-Type": "application/json",
    },
    method: "POST",
  });
}

export function confirmPasswordReset(input: { token: string; password: string }) {
  return apiClient<{ ok: true }>(`${getApiBaseUrl()}/auth/password-reset/confirm`, {
    body: JSON.stringify(input),
    headers: {
      "Content-Type": "application/json",
    },
    method: "POST",
  });
}

export function verifyEmail(input: { token: string }) {
  return apiClient<{ ok: true }>(`${getApiBaseUrl()}/auth/email/verify`, {
    body: JSON.stringify(input),
    headers: {
      "Content-Type": "application/json",
    },
    method: "POST",
  });
}
