import { UserRole } from "@ai-powered-ats/db";

export const ORGANIZATION_MEMBER_ROLES = [
  UserRole.ADMIN,
  UserRole.RECRUITER,
  UserRole.HIRING_MANAGER,
] as const;

export const ADMIN_ONLY_ROLES = [UserRole.ADMIN] as const;

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  [UserRole.ADMIN]: [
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
  [UserRole.RECRUITER]: [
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
  [UserRole.HIRING_MANAGER]: [
    "application:read",
    "candidate:read",
    "organization:read",
    "job:read",
    "user:update_self",
  ],
};
