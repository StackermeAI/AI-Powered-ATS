export type JobStatus = "DRAFT" | "PUBLISHED" | "CLOSED";

export type EmploymentType =
  | "FULL_TIME"
  | "PART_TIME"
  | "CONTRACT"
  | "INTERN"
  | "TEMPORARY";

export type Job = {
  id: string;
  organizationId: string;
  title: string;
  slug: string;
  department: string | null;
  location: string | null;
  employmentType: EmploymentType | null;
  description: string;
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
};

export type JobSummary = Pick<
  Job,
  "id" | "title" | "slug" | "department" | "location" | "employmentType" | "status"
>;
