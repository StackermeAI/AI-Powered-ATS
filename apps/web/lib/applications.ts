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

export type ApplicationRankingOption = (typeof APPLICATION_RANKING_OPTIONS)[number];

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
    recruiterRating: 5,
    recruiterEvaluationNotes:
      "Strong platform design signal. Moves clearly, frames tradeoffs well, and looks ready for final-panel calibration on leadership scope.",
    score: 91,
    semanticScore: 88,
    hybridScore: 90,
    scoreRecommendation: "strong_yes",
    matchedSkills: ["Design systems", "Cross-functional collaboration", "Prototyping"],
    missingSkills: ["People management at scale"],
    strengths: [
      "Brings strong design systems depth that lines up with the platform design brief.",
      "Portfolio narrative shows repeated partnership with engineering on shipped workflow improvements.",
      "Interview-ready communication style is already visible in prior cross-functional leadership work.",
    ],
    gaps: [
      "Managerial scope is lighter than the longest-range team planning expected in this role.",
    ],
    recommendationSummary:
      "Strong match for the core product and systems work. Recruiter conversation should test leadership range and organizational influence.",
    recruiterSummary:
      "High-signal platform design candidate with deep systems thinking, credible engineering partnership, and a portfolio that maps cleanly to recruiter tooling. Best next step is a focused panel on design leadership scope.",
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
    recruiterRating: 4,
    recruiterEvaluationNotes:
      "Very solid recruiter screen profile. Need to verify recent ownership of production AI integrations before moving to the next round.",
    score: 87,
    semanticScore: 92,
    hybridScore: 90,
    scoreRecommendation: "yes",
    matchedSkills: ["TypeScript", "Distributed systems", "Internal tooling"],
    missingSkills: ["Hands-on AI product delivery"],
    strengths: [
      "Resume shows direct ATS and workflow platform experience instead of adjacent backend work only.",
      "Strong technical overlap in TypeScript, API design, and queue-backed ingestion pipelines.",
      "Semantic match is especially high because prior projects mirror the job's internal-tooling focus.",
    ],
    gaps: [
      "OpenAI or LLM integration experience is implied but not clearly proven in shipped product work.",
    ],
    recommendationSummary:
      "Worth moving forward quickly. Technical fit is high, with one recruiter note to probe applied AI delivery depth.",
    recruiterSummary:
      "Very strong engineering fit for the ATS roadmap. The profile is especially compelling for platform-minded execution, though the screen should verify recent production AI integration ownership.",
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
    recruiterRating: 5,
    recruiterEvaluationNotes:
      "Exceptionally clear operational fit with low ramp risk. Communication and process ownership both came through strongly.",
    score: 93,
    semanticScore: 89,
    hybridScore: 91,
    scoreRecommendation: "strong_yes",
    matchedSkills: ["Interview coordination", "Stakeholder communication", "Process ownership"],
    missingSkills: [],
    strengths: [
      "Operational background aligns closely with the high-volume recruiting support needs in the job.",
      "Resume examples show clear ownership of logistics, communications, and handoff reliability.",
      "Low-risk recruiter recommendation because the candidate already operates in similar team rhythms.",
    ],
    gaps: [],
    recommendationSummary:
      "Clear hire. The candidate covers the execution-heavy workflow needs with very little ramp risk.",
    recruiterSummary:
      "Exceptionally recruiter-friendly profile: organized, execution-oriented, and already fluent in the kinds of handoffs that keep high-volume hiring on track.",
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
    recruiterRating: 4,
    recruiterEvaluationNotes:
      "Reliable late-stage profile. Domain crossover is the only open question, but overall operating depth is strong.",
    score: 89,
    semanticScore: 84,
    hybridScore: 87,
    scoreRecommendation: "yes",
    matchedSkills: ["Revenue operations", "Forecasting", "Cross-functional planning"],
    missingSkills: ["Recruiting-adjacent operations exposure"],
    strengths: [
      "Strong operational rigor and cross-functional planning history make the late-stage case easy to support.",
      "Candidate has enough systems and process leadership to ramp into complex tooling quickly.",
    ],
    gaps: [
      "Less direct evidence of working in recruiting or talent-adjacent operational environments.",
    ],
    recommendationSummary:
      "Good offer-stage candidate with transferable systems strength. Final conversations should validate domain adaptability.",
    recruiterSummary:
      "Solid late-stage revops profile with reliable operating depth. Recruiter positioning should focus on systems leadership and confirm comfort with talent-side workflows.",
    interviewKit: null,
    source: "Recruiter outreach",
    appliedAt: "2026-04-04T13:20:00.000Z",
    updatedAt: "2026-04-14T11:20:00.000Z",
  },
];

function sortApplications<T extends Application>(applications: T[]) {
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
