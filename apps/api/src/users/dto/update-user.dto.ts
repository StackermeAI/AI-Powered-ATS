import type { UserRole } from "@ai-powered-ats/db";

export class UpdateUserDto {
  name?: string | null;
  role?: UserRole;
}
