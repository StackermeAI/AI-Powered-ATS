import type { UserRole } from "@ai-powered-ats/db";

export class UpdateOrganizationMemberDto {
  name?: string | null;
  role?: UserRole;
}
