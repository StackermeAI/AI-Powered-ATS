import type { UserRole } from "@ai-powered-ats/db";

export class AddOrganizationMemberDto {
  name?: string | null;
  email!: string;
  role?: UserRole;
  password?: string;
}
