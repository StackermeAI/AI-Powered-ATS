import {
  APPLICATION_STAGE_TRANSITIONS,
  APPLICATION_STATUSES,
  canTransitionApplicationStage,
  DEFAULT_APPLICATION_PIPELINE,
  getAllowedApplicationStageTransitions,
  TERMINAL_APPLICATION_STAGES,
  type Application,
  type ApplicationDetail,
  type ApplicationStage,
  type ApplicationStageTransitionMap,
  type ApplicationStatus,
  type UpdateApplicationReviewInput,
} from "../../../packages/types/src/application";

import {
  CANDIDATES_STORAGE_KEY,
  readCandidatesFromStorage,
} from "./candidates";
import { JOBS_STORAGE_KEY, readJobsFromStorage } from "./jobs";

export {
  APPLICATION_STAGE_TRANSITIONS,
  APPLICATION_STATUSES,
  canTransitionApplicationStage,
  DEFAULT_APPLICATION_PIPELINE,
  getAllowedApplicationStageTransitions,
  TERMINAL_APPLICATION_STAGES,
  type Application,
  type ApplicationDetail,
  type ApplicationStage,
  type ApplicationStageTransitionMap,
  type ApplicationStatus,
  type UpdateApplicationReviewInput,
};

export const APPLICATIONS_STORAGE_KEY = "ats-dashboard-applications";
export const APPLICATION_RANKING_OPTIONS = ["updated", "score", "semantic", "hybrid"] as const;
const LEGACY_APPLICATION_IDS = new Set([
  "application-rina-platform",
  "application-elliot-engineer",
  "application-khadija-ops",
  "application-mateo-revops",
]);

export type ApplicationRankingOption = (typeof APPLICATION_RANKING_OPTIONS)[number];

const dateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function sortApplications<T extends Application>(applications: T[]) {
  return [...applications].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

export function formatApplicationStatus(status: ApplicationStatus) {
  return status.toLowerCase().replace(/^./, (character) => character.toUpperCase());
}

export function formatScoreRecommendation(recommendation: string | null) {
  if (!recommendation) {
    return "Awaiting AI recommendation";
  }

  return recommendation
    .split("_")
    .map((part) => part.replace(/^./, (character) => character.toUpperCase()))
    .join(" ");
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

export function getApplicationRankingScore(
  application: Application,
  ranking: ApplicationRankingOption,
) {
  if (ranking === "semantic") {
    return application.semanticScore;
  }

  if (ranking === "hybrid") {
    return application.hybridScore;
  }

  return application.score;
}

export function formatApplicationScore(value: number | null) {
  return value === null ? "Pending" : `${Math.round(value)}/100`;
}

export function formatRecruiterRating(value: number | null) {
  return value === null ? "Not rated" : `${value}/5`;
}

export function sortApplicationsByRanking<T extends Application>(
  applications: T[],
  ranking: ApplicationRankingOption,
): T[];
export function sortApplicationsByRanking<T extends Application>(
  applications: T[],
  ranking: ApplicationRankingOption,
) {
  if (ranking === "updated") {
    return sortApplications(applications);
  }

  return [...applications].sort((left, right) => {
    const leftScore = getApplicationRankingScore(left, ranking) ?? Number.NEGATIVE_INFINITY;
    const rightScore = getApplicationRankingScore(right, ranking) ?? Number.NEGATIVE_INFINITY;

    if (rightScore !== leftScore) {
      return rightScore - leftScore;
    }

    return new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime();
  });
}

export function readApplicationsFromStorage() {
  if (typeof window === "undefined") {
    return [];
  }

  const rawValue = window.localStorage.getItem(APPLICATIONS_STORAGE_KEY);

  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue) as Application[];

    if (!Array.isArray(parsed)) {
      window.localStorage.removeItem(APPLICATIONS_STORAGE_KEY);
      return [];
    }

    const applications = parsed
      .filter((application) => !LEGACY_APPLICATION_IDS.has(application.id))
      .map((application) => normalizeApplication(application));

    if (applications.length !== parsed.length) {
      window.localStorage.setItem(APPLICATIONS_STORAGE_KEY, JSON.stringify(sortApplications(applications)));
    }

    return sortApplications(applications);
  } catch {
    window.localStorage.removeItem(APPLICATIONS_STORAGE_KEY);
    return [];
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
    recruiterRating: application.recruiterRating ?? null,
    recruiterEvaluationNotes: application.recruiterEvaluationNotes ?? null,
    score: application.score ?? null,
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
