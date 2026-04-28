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
  type ApplyToJobInput,
  type UpdateApplicationReviewInput,
} from "../../../packages/types/src/application";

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
  type ApplyToJobInput,
  type UpdateApplicationReviewInput,
};

export const APPLICATION_RANKING_OPTIONS = ["updated", "score", "semantic", "hybrid"] as const;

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
