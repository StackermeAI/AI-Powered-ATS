import { UserRole } from "@ai-powered-ats/db";

export const ORGANIZATION_MEMBER_ROLES = [
  UserRole.ADMIN,
  UserRole.RECRUITER,
  UserRole.HIRING_MANAGER,
] as const;

export const ADMIN_ONLY_ROLES = [UserRole.ADMIN] as const;

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  [UserRole.ADMIN]: [
    "organization:read",
    "organization:manage",
    "organization:invite_members",
    "user:read",
    "user:update",
    "user:update_role",
  ],
  [UserRole.RECRUITER]: [
    "organization:read",
    "user:read",
    "user:update_self",
  ],
  [UserRole.HIRING_MANAGER]: [
    "organization:read",
    "user:update_self",
  ],
};
