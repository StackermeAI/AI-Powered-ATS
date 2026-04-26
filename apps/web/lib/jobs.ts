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

export const JOBS_STORAGE_KEY = "ats-dashboard-jobs";
export const LOCAL_ORGANIZATION_ID = "local-workspace";
export const LEGACY_JOB_IDS = new Set([
  "job-platform-designer",
  "job-senior-full-stack-engineer",
  "job-revenue-operations-lead",
  "job-talent-operations-coordinator",
]);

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

export function readJobsFromStorage() {
  if (typeof window === "undefined") {
    return [];
  }

  const rawValue = window.localStorage.getItem(JOBS_STORAGE_KEY);

  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue) as Job[];

    if (!Array.isArray(parsed)) {
      window.localStorage.removeItem(JOBS_STORAGE_KEY);
      return [];
    }

    const jobs = parsed
      .filter((job) => !LEGACY_JOB_IDS.has(job.id))
      .map((job) => normalizeJob(job));

    if (jobs.length !== parsed.length) {
      window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(sortJobs(jobs)));
    }

    return sortJobs(jobs);
  } catch {
    window.localStorage.removeItem(JOBS_STORAGE_KEY);
    return [];
  }
}

export function readPublishedJobsFromStorage() {
  return readJobsFromStorage().filter(isPublishedJob);
}

export function getPublishedJobById(jobId: string) {
  return readPublishedJobsFromStorage().find((job) => job.id === jobId) ?? null;
}

function writeJobsToStorage(jobs: Job[]) {
  const nextJobs = sortJobs(jobs);
  window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(nextJobs));
  return nextJobs;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getUniqueSlug(title: string, jobs: Job[], currentJobId?: string) {
  const baseSlug = slugify(title) || "job-opening";
  let nextSlug = baseSlug;
  let index = 2;

  while (jobs.some((job) => job.slug === nextSlug && job.id !== currentJobId)) {
    nextSlug = `${baseSlug}-${index}`;
    index += 1;
  }

  return nextSlug;
}

function normalizeJobPayload(input: CreateJobInput | UpdateJobInput, existingJob?: Job) {
  const title = input.title?.trim() ?? existingJob?.title ?? "";
  const description = input.description?.trim() ?? existingJob?.description ?? "";

  if (!title) {
    throw new Error("A job title is required.");
  }

  if (!description) {
    throw new Error("A job description is required.");
  }

  return {
    title,
    department: normalizeOptionalText(input.department ?? existingJob?.department ?? null),
    location: normalizeOptionalText(input.location ?? existingJob?.location ?? null),
    employmentType: (input.employmentType ?? existingJob?.employmentType ?? null) as
      | EmploymentType
      | null,
    description,
  };
}

export function createJobInStorage(input: CreateJobInput) {
  const jobs = readJobsFromStorage();
  const normalized = normalizeJobPayload(input);
  const now = new Date().toISOString();
  const newJob: Job = {
    id: typeof crypto !== "undefined" ? crypto.randomUUID() : `job-${Date.now()}`,
    organizationId: LOCAL_ORGANIZATION_ID,
    slug: getUniqueSlug(input.slug?.trim() || normalized.title, jobs),
    status: "DRAFT",
    createdAt: now,
    updatedAt: now,
    experienceLevel: null,
    requiredSkills: [],
    preferredSkills: [],
    ...normalized,
  };

  const normalizedJob = normalizeJob(newJob);
  writeJobsToStorage([normalizedJob, ...jobs]);
  return normalizedJob;
}

export function updateJobInStorage(jobId: string, input: UpdateJobInput) {
  const jobs = readJobsFromStorage();
  const job = jobs.find((entry) => entry.id === jobId);

  if (!job) {
    throw new Error("The selected job could not be found.");
  }

  const normalized = normalizeJobPayload(input, job);
  const updatedJob: Job = {
    ...job,
    ...normalized,
    slug: input.slug?.trim() ? getUniqueSlug(input.slug, jobs, job.id) : job.slug,
    updatedAt: new Date().toISOString(),
  };

  writeJobsToStorage(jobs.map((entry) => (entry.id === jobId ? updatedJob : entry)));
  return updatedJob;
}

export function setJobStatusInStorage(jobId: string, status: JobStatus) {
  const jobs = readJobsFromStorage();
  const job = jobs.find((entry) => entry.id === jobId);

  if (!job) {
    throw new Error("The selected job could not be found.");
  }

  const updatedJob: Job = {
    ...job,
    status,
    updatedAt: new Date().toISOString(),
  };

  writeJobsToStorage(jobs.map((entry) => (entry.id === jobId ? updatedJob : entry)));
  return updatedJob;
}
