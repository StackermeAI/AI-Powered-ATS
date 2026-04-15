import type { UserRole } from "@ai-powered-ats/db";

export type AuthenticatedUser = {
  id: string;
  email: string;
  role: UserRole;
  organizationId: string;
  name: string | null;
};
