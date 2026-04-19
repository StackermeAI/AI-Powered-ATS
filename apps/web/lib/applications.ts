import {
  APPLICATION_STATUSES,
  DEFAULT_APPLICATION_PIPELINE,
  TERMINAL_APPLICATION_STAGES,
  type Application,
  type ApplicationDetail,
  type ApplicationStage,
  type ApplicationStatus,
} from "../../../packages/types/src/application";

import {
  CANDIDATES_STORAGE_KEY,
  readCandidatesFromStorage,
} from "./candidates";
import { JOBS_STORAGE_KEY, readJobsFromStorage } from "./jobs";

export {
  APPLICATION_STATUSES,
  DEFAULT_APPLICATION_PIPELINE,
  TERMINAL_APPLICATION_STAGES,
  type Application,
  type ApplicationDetail,
  type ApplicationStage,
  type ApplicationStatus,
};

export const APPLICATIONS_STORAGE_KEY = "ats-dashboard-applications";

const dateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const demoApplications: Application[] = [
  {
    id: "application-rina-platform",
    jobId: "job-platform-designer",
    candidateId: "candidate-rina-solis",
    status: "INTERVIEW",
    score: 91,
    semanticScore: null,
    hybridScore: null,
    scoreRecommendation: "strong_yes",
    matchedSkills: [],
    missingSkills: [],
    strengths: [],
    gaps: [],
    recommendationSummary: null,
    recruiterSummary: null,
    interviewKit: null,
    source: "Referral",
    appliedAt: "2026-04-11T10:00:00.000Z",
    updatedAt: "2026-04-16T07:30:00.000Z",
  },
  {
    id: "application-elliot-engineer",
    jobId: "job-senior-full-stack-engineer",
    candidateId: "candidate-elliot-tan",
    status: "SCREENING",
    score: 87,
    semanticScore: null,
    hybridScore: null,
    scoreRecommendation: "yes",
    matchedSkills: [],
    missingSkills: [],
    strengths: [],
    gaps: [],
    recommendationSummary: null,
    recruiterSummary: null,
    interviewKit: null,
    source: "Inbound",
    appliedAt: "2026-04-10T15:00:00.000Z",
    updatedAt: "2026-04-15T12:45:00.000Z",
  },
  {
    id: "application-khadija-ops",
    jobId: "job-talent-operations-coordinator",
    candidateId: "candidate-khadija-noor",
    status: "HIRED",
    score: 93,
    semanticScore: null,
    hybridScore: null,
    scoreRecommendation: "strong_yes",
    matchedSkills: [],
    missingSkills: [],
    strengths: [],
    gaps: [],
    recommendationSummary: null,
    recruiterSummary: null,
    interviewKit: null,
    source: "Sourced",
    appliedAt: "2026-04-08T09:30:00.000Z",
    updatedAt: "2026-04-13T09:00:00.000Z",
  },
  {
    id: "application-mateo-revops",
    jobId: "job-revenue-operations-lead",
    candidateId: "candidate-mateo-vargas",
    status: "OFFER",
    score: 89,
    semanticScore: null,
    hybridScore: null,
    scoreRecommendation: "yes",
    matchedSkills: [],
    missingSkills: [],
    strengths: [],
    gaps: [],
    recommendationSummary: null,
    recruiterSummary: null,
    interviewKit: null,
    source: "Recruiter outreach",
    appliedAt: "2026-04-04T13:20:00.000Z",
    updatedAt: "2026-04-14T11:20:00.000Z",
  },
];

function sortApplications(applications: Application[]) {
  return [...applications].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

function ensureStorageSeed() {
  if (typeof window === "undefined") {
    return sortApplications(demoApplications);
  }

  const existing = window.localStorage.getItem(APPLICATIONS_STORAGE_KEY);

  if (!existing) {
    window.localStorage.setItem(APPLICATIONS_STORAGE_KEY, JSON.stringify(demoApplications));
    return sortApplications(demoApplications);
  }

  return null;
}

export function formatApplicationStatus(status: ApplicationStatus) {
  return status.toLowerCase().replace(/^./, (character) => character.toUpperCase());
}

export function formatApplicationDate(timestamp: string) {
  return dateFormatter.format(new Date(timestamp));
}

export function formatApplicationRelativeUpdate(timestamp: string) {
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

  return `Updated ${formatApplicationDate(timestamp)}`;
}

export function isTerminalApplicationStatus(status: ApplicationStatus) {
  return status === "HIRED" || status === "REJECTED";
}

export function readApplicationsFromStorage() {
  const seededApplications = ensureStorageSeed();

  if (seededApplications) {
    return seededApplications;
  }

  if (typeof window === "undefined") {
    return sortApplications(demoApplications);
  }

  const rawValue = window.localStorage.getItem(APPLICATIONS_STORAGE_KEY);

  if (!rawValue) {
    return sortApplications(demoApplications);
  }

  try {
    const parsed = JSON.parse(rawValue) as Application[];

    if (!Array.isArray(parsed)) {
      return sortApplications(demoApplications);
    }

    return sortApplications(parsed.map((application) => normalizeApplication(application)));
  } catch {
    window.localStorage.setItem(APPLICATIONS_STORAGE_KEY, JSON.stringify(demoApplications));
    return sortApplications(demoApplications);
  }
}

function writeApplicationsToStorage(applications: Application[]) {
  const nextApplications = sortApplications(applications);
  window.localStorage.setItem(APPLICATIONS_STORAGE_KEY, JSON.stringify(nextApplications));
  return nextApplications;
}

function normalizeApplication(application: Application): Application {
  return {
    ...application,
    semanticScore: application.semanticScore ?? null,
    hybridScore: application.hybridScore ?? null,
    scoreRecommendation: application.scoreRecommendation ?? null,
    matchedSkills: application.matchedSkills ?? [],
    missingSkills: application.missingSkills ?? [],
    strengths: application.strengths ?? [],
    gaps: application.gaps ?? [],
    recommendationSummary: application.recommendationSummary ?? null,
    recruiterSummary: application.recruiterSummary ?? null,
    interviewKit: application.interviewKit ?? null,
  };
}

export function readApplicationDetailsFromStorage() {
  const applications = readApplicationsFromStorage();
  const jobs = readJobsFromStorage();
  const candidates = readCandidatesFromStorage();

  return applications
    .map((application) => {
      const job = jobs.find((entry) => entry.id === application.jobId);
      const candidate = candidates.find((entry) => entry.id === application.candidateId);

      if (!job || !candidate) {
        return null;
      }

      return {
        ...application,
        job,
        candidate,
      } satisfies ApplicationDetail;
    })
    .filter((application): application is ApplicationDetail => application !== null);
}

export function updateApplicationStatusInStorage(
  applicationId: string,
  status: ApplicationStage,
) {
  const applications = readApplicationsFromStorage();
  const application = applications.find((entry) => entry.id === applicationId);

  if (!application) {
    throw new Error("The selected application could not be found.");
  }

  if (isTerminalApplicationStatus(application.status)) {
    throw new Error("This application is already in a terminal state and can no longer be moved.");
  }

  if (!APPLICATION_STATUSES.includes(status)) {
    throw new Error("The requested application stage is not valid.");
  }

  const updatedApplication: Application = {
    ...application,
    status,
    updatedAt: new Date().toISOString(),
  };

  writeApplicationsToStorage(
    applications.map((entry) => (entry.id === applicationId ? updatedApplication : entry)),
  );

  return updatedApplication;
}

export function getApplicationStorageKeys() {
  return [APPLICATIONS_STORAGE_KEY, JOBS_STORAGE_KEY, CANDIDATES_STORAGE_KEY];
}
