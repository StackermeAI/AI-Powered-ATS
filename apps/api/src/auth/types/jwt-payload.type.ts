import type { UserRole } from "@ai-powered-ats/db";

export type JwtPayload = {
  sub: string;
  email: string;
  role: UserRole;
  organizationId: string;
  name: string | null;
  iat: number;
  exp: number;
};
