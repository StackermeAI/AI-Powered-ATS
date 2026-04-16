export const USER_ROLES = ["ADMIN", "RECRUITER", "HIRING_MANAGER"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ORGANIZATION_MEMBER_ROLES = USER_ROLES;

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  ADMIN: [
    "application:create",
    "application:read",
    "application:update_stage",
    "candidate:create",
    "candidate:read",
    "organization:read",
    "organization:manage",
    "organization:invite_members",
    "job:create",
    "job:read",
    "job:update",
    "job:publish",
    "user:read",
    "user:update",
    "user:update_role",
  ],
  RECRUITER: [
    "application:create",
    "application:read",
    "application:update_stage",
    "candidate:create",
    "candidate:read",
    "organization:read",
    "job:create",
    "job:read",
    "job:update",
    "job:publish",
    "user:read",
    "user:update_self",
  ],
  HIRING_MANAGER: [
    "application:read",
    "candidate:read",
    "organization:read",
    "job:read",
    "user:update_self",
  ],
};

export type User = {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
};

export type AuthUser = Pick<User, "id" | "email" | "role" | "organizationId" | "name">;

export type UpdateOwnUserInput = {
  name?: string | null;
};

export type UpdateUserInput = {
  name?: string | null;
  role?: UserRole;
};
