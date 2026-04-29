import {
  EMPLOYMENT_TYPES,
  JOB_STATUSES,
  type CreateJobInput,
  type EmploymentType,
  type Job,
  type JobStatus,
  type UpdateJobInput,
} from "../../../packages/types/src/job";

export {
  EMPLOYMENT_TYPES,
  JOB_STATUSES,
  type CreateJobInput,
  type EmploymentType,
  type Job,
  type JobStatus,
  type UpdateJobInput,
};

const dateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function sortJobs(jobs: Job[]) {
  return [...jobs].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

function normalizeOptionalText(value?: string | null) {
  const nextValue = value?.trim();
  return nextValue ? nextValue : null;
}

function normalizeJob(job: Job): Job {
  return {
    ...job,
    experienceLevel: normalizeOptionalText(job.experienceLevel),
    requiredSkills: job.requiredSkills ?? [],
    preferredSkills: job.preferredSkills ?? [],
  };
}

export function formatEmploymentType(employmentType: EmploymentType | null) {
  if (!employmentType) {
    return "Flexible";
  }

  return employmentType.toLowerCase().split("_").join(" ");
}

export function formatJobStatus(status: JobStatus) {
  return status.toLowerCase().replace(/^./, (character) => character.toUpperCase());
}

export function formatJobDate(timestamp: string) {
  return dateFormatter.format(new Date(timestamp));
}

export function formatRelativeUpdate(timestamp: string) {
  const deltaMs = Date.now() - new Date(timestamp).getTime();
  const hours = Math.floor(deltaMs / (1000 * 60 * 60));

  if (hours < 1) {
    return "Updated just now";
  }

  if (hours < 24) {
    return `Updated ${hours}h ago`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `Updated ${days}d ago`;
  }

  return `Updated ${formatJobDate(timestamp)}`;
}

export function isPublishedJob(job: Job) {
  return job.status === "PUBLISHED";
}

export function normalizeJobs(jobs: Job[]) {
  return sortJobs(jobs.map((job) => normalizeJob(job)));
}

export function normalizeJobPayload(input: CreateJobInput | UpdateJobInput, existingJob?: Job) {
  const title = input.title?.trim() ?? existingJob?.title ?? "";
  const description = input.description?.trim() ?? existingJob?.description ?? "";
  const slug = input.slug?.trim() ?? undefined;

  if (!title) {
    throw new Error("A job title is required.");
  }

  if (!description) {
    throw new Error("A job description is required.");
  }

  return {
    title,
    ...(slug ? { slug } : {}),
    department: normalizeOptionalText(input.department ?? existingJob?.department ?? null),
    location: normalizeOptionalText(input.location ?? existingJob?.location ?? null),
    employmentType: (input.employmentType ?? existingJob?.employmentType ?? null) as
      | EmploymentType
      | null,
    description,
  };
}
