import type { User, UserRole } from "./user";

export type Organization = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
};

export type OrganizationWithMembers = Organization & {
  members: User[];
};

export type CreateOrganizationInput = {
  name: string;
  slug?: string;
  ownerName?: string | null;
  ownerEmail: string;
  ownerPassword: string;
};

export type AddOrganizationMemberInput = {
  name?: string | null;
  email: string;
  role?: UserRole;
  password?: string;
};
