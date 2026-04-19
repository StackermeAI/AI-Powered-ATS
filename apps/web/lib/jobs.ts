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
export const DEMO_ORGANIZATION_ID = "stackhire-labs";

const dateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const demoJobs: Job[] = [
  {
    id: "job-platform-designer",
    organizationId: DEMO_ORGANIZATION_ID,
    title: "Platform Designer",
    slug: "platform-designer",
    department: "Design",
    location: "Remote, US",
    employmentType: "FULL_TIME",
    experienceLevel: null,
    description:
      "Lead product and systems design across the recruiter workspace, partner with engineering on interaction details, and translate research into crisp shipping decisions.",
    requiredSkills: [],
    preferredSkills: [],
    status: "DRAFT",
    createdAt: "2026-04-05T08:30:00.000Z",
    updatedAt: "2026-04-15T13:10:00.000Z",
  },
  {
    id: "job-senior-full-stack-engineer",
    organizationId: DEMO_ORGANIZATION_ID,
    title: "Senior Full Stack Engineer",
    slug: "senior-full-stack-engineer",
    department: "Engineering",
    location: "Colombo Hybrid",
    employmentType: "FULL_TIME",
    experienceLevel: null,
    description:
      "Build recruiter-facing product flows from brief to production, collaborate closely with backend teammates, and help harden the ATS experience for growing hiring teams.",
    requiredSkills: [],
    preferredSkills: [],
    status: "PUBLISHED",
    createdAt: "2026-03-22T10:00:00.000Z",
    updatedAt: "2026-04-16T06:45:00.000Z",
  },
  {
    id: "job-revenue-operations-lead",
    organizationId: DEMO_ORGANIZATION_ID,
    title: "Revenue Operations Lead",
    slug: "revenue-operations-lead",
    department: "Operations",
    location: "Remote, EMEA",
    employmentType: "FULL_TIME",
    experienceLevel: null,
    description:
      "Own planning rhythms, pipeline analytics, and cross-functional forecasting while partnering with recruiting and leadership on hiring demand visibility.",
    requiredSkills: [],
    preferredSkills: [],
    status: "PUBLISHED",
    createdAt: "2026-03-11T09:20:00.000Z",
    updatedAt: "2026-04-14T16:05:00.000Z",
  },
  {
    id: "job-talent-operations-coordinator",
    organizationId: DEMO_ORGANIZATION_ID,
    title: "Talent Operations Coordinator",
    slug: "talent-operations-coordinator",
    department: "People",
    location: "Remote, APAC",
    employmentType: "CONTRACT",
    experienceLevel: null,
    description:
      "Support candidate logistics, recruiter scheduling, and day-to-day recruiting operations for high-volume openings with careful process ownership.",
    requiredSkills: [],
    preferredSkills: [],
    status: "CLOSED",
    createdAt: "2026-02-18T12:15:00.000Z",
    updatedAt: "2026-04-08T11:00:00.000Z",
  },
];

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

function ensureStorageSeed() {
  if (typeof window === "undefined") {
    return sortJobs(demoJobs.map((job) => normalizeJob(job)));
  }

  const existing = window.localStorage.getItem(JOBS_STORAGE_KEY);

  if (!existing) {
    const seededJobs = sortJobs(demoJobs.map((job) => normalizeJob(job)));
    window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(seededJobs));
    return seededJobs;
  }

  return null;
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
  const seededJobs = ensureStorageSeed();

  if (seededJobs) {
    return seededJobs;
  }

  if (typeof window === "undefined") {
    return sortJobs(demoJobs.map((job) => normalizeJob(job)));
  }

  const rawValue = window.localStorage.getItem(JOBS_STORAGE_KEY);

  if (!rawValue) {
    return sortJobs(demoJobs);
  }

  try {
    const parsed = JSON.parse(rawValue) as Job[];

    if (!Array.isArray(parsed)) {
      return sortJobs(demoJobs.map((job) => normalizeJob(job)));
    }

    return sortJobs(parsed.map((job) => normalizeJob(job)));
  } catch {
    const seededJobs = sortJobs(demoJobs.map((job) => normalizeJob(job)));
    window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(seededJobs));
    return seededJobs;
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
    organizationId: DEMO_ORGANIZATION_ID,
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
