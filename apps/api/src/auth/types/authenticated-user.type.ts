import type { UserRole } from "@ai-powered-ats/db";

export type AuthenticatedUser = {
  id: string;
  sessionId: string;
  email: string;
  role: UserRole;
  organizationId: string;
  name: string | null;
};
