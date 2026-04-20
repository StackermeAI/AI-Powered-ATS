"use client";

import { type DashboardSession } from "@/lib/auth";
import { apiClient, getApiBaseUrl } from "@/lib/api-client";

type AuthApiResponse = {
  accessToken: string;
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

async function buildDashboardSession(response: AuthApiResponse) {
  const organization = await apiClient<OrganizationProfile>(`${getApiBaseUrl()}/organizations/me`, {
    headers: {
      Authorization: `Bearer ${response.accessToken}`,
    },
  });

  return {
    accessToken: response.accessToken,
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

export async function registerAccount(input: {
  email: string;
  password: string;
  name: string;
  organizationName: string;
}) {
  const response = await apiClient<AuthApiResponse>(`${getApiBaseUrl()}/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  return buildDashboardSession(response);
}
