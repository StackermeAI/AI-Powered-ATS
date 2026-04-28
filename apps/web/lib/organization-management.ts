import { apiClient, getApiBaseUrl } from "./api-client";
import type { AuthRole } from "./auth";

export type OrganizationMember = {
  id: string;
  name: string | null;
  email: string;
  role: AuthRole;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
};

export type OrganizationInvitation = {
  id: string;
  email: string;
  role: AuthRole;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  invitedById: string | null;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
};

export type OrganizationDetails = {
  id: string;
  name: string;
  slug: string;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
  members: OrganizationMember[];
  invitations: OrganizationInvitation[];
};

function authHeaders(accessToken: string) {
  return {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };
}

export function getOrganizationDetails(accessToken: string) {
  return apiClient<OrganizationDetails>(`${getApiBaseUrl()}/organizations/me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
}

export function updateOrganizationSettings(
  accessToken: string,
  input: { name?: string; slug?: string },
) {
  return apiClient<OrganizationDetails>(`${getApiBaseUrl()}/organizations/me/settings`, {
    body: JSON.stringify(input),
    headers: authHeaders(accessToken),
    method: "PATCH",
  });
}

export function inviteOrganizationMember(
  accessToken: string,
  input: { email: string; name?: string; role: AuthRole },
) {
  return apiClient<{ invitation: OrganizationInvitation; acceptUrl: string }>(
    `${getApiBaseUrl()}/organizations/me/members`,
    {
      body: JSON.stringify(input),
      headers: authHeaders(accessToken),
      method: "POST",
    },
  );
}

export function updateOrganizationMember(
  accessToken: string,
  userId: string,
  input: { name?: string | null; role?: AuthRole },
) {
  return apiClient<OrganizationMember>(`${getApiBaseUrl()}/organizations/me/members/${userId}`, {
    body: JSON.stringify(input),
    headers: authHeaders(accessToken),
    method: "PATCH",
  });
}

export function removeOrganizationMember(accessToken: string, userId: string) {
  return apiClient<{ ok: true }>(`${getApiBaseUrl()}/organizations/me/members/${userId}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    method: "DELETE",
  });
}

export function transferOrganizationOwner(accessToken: string, userId: string) {
  return apiClient<OrganizationDetails>(`${getApiBaseUrl()}/organizations/me/owner/transfer`, {
    body: JSON.stringify({ userId }),
    headers: authHeaders(accessToken),
    method: "POST",
  });
}

export function revokeOrganizationInvitation(accessToken: string, invitationId: string) {
  return apiClient<{ ok: true }>(`${getApiBaseUrl()}/organizations/me/invitations/${invitationId}/revoke`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    method: "POST",
  });
}

export function acceptOrganizationInvitation(input: {
  token: string;
  name: string;
  password: string;
}) {
  return apiClient<{ member: OrganizationMember }>(`${getApiBaseUrl()}/organizations/invitations/accept`, {
    body: JSON.stringify(input),
    headers: {
      "Content-Type": "application/json",
    },
    method: "POST",
  });
}
