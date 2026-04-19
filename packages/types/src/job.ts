export const JOB_STATUSES = ["DRAFT", "PUBLISHED", "CLOSED"] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

export type EmploymentType =
  | "FULL_TIME"
  | "PART_TIME"
  | "CONTRACT"
  | "INTERN"
  | "TEMPORARY";

export const EMPLOYMENT_TYPES = [
  "FULL_TIME",
  "PART_TIME",
  "CONTRACT",
  "INTERN",
  "TEMPORARY",
] as const;

export type Job = {
  id: string;
  organizationId: string;
  title: string;
  slug: string;
  department: string | null;
  location: string | null;
  employmentType: EmploymentType | null;
  experienceLevel: string | null;
  description: string;
  requiredSkills: string[];
  preferredSkills: string[];
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
};

export type JobSummary = Pick<
  Job,
  "id" | "title" | "slug" | "department" | "location" | "employmentType" | "status"
>;

export type CreateJobInput = {
  title: string;
  slug?: string;
  department?: string | null;
  location?: string | null;
  employmentType?: EmploymentType | null;
  description: string;
};

export type UpdateJobInput = {
  title?: string;
  slug?: string;
  department?: string | null;
  location?: string | null;
  employmentType?: EmploymentType | null;
  description?: string;
};
