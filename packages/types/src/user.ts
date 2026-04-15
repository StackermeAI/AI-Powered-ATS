export type UserRole = "ADMIN" | "RECRUITER" | "HIRING_MANAGER";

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
