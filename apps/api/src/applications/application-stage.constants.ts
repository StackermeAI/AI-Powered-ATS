import { ApplicationStatus } from "@ai-powered-ats/db";

export type ApplicationStageDefinition = {
  key: ApplicationStatus;
  label: string;
  order: number;
  terminal: boolean;
};

export type ApplicationStageTransitionMap = Record<
  ApplicationStatus,
  readonly ApplicationStatus[]
>;

export const TERMINAL_APPLICATION_STATUSES = [
  ApplicationStatus.HIRED,
  ApplicationStatus.REJECTED,
] as const;

export const DEFAULT_APPLICATION_PIPELINE: ApplicationStageDefinition[] = [
  { key: ApplicationStatus.APPLIED, label: "Applied", order: 1, terminal: false },
  { key: ApplicationStatus.SCREENING, label: "Screening", order: 2, terminal: false },
  { key: ApplicationStatus.INTERVIEW, label: "Interview", order: 3, terminal: false },
  { key: ApplicationStatus.OFFER, label: "Offer", order: 4, terminal: false },
  { key: ApplicationStatus.HIRED, label: "Hired", order: 5, terminal: true },
  { key: ApplicationStatus.REJECTED, label: "Rejected", order: 6, terminal: true },
];

export const APPLICATION_STAGE_TRANSITIONS: ApplicationStageTransitionMap = {
  [ApplicationStatus.APPLIED]: [ApplicationStatus.SCREENING, ApplicationStatus.REJECTED],
  [ApplicationStatus.SCREENING]: [
    ApplicationStatus.APPLIED,
    ApplicationStatus.INTERVIEW,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.INTERVIEW]: [
    ApplicationStatus.SCREENING,
    ApplicationStatus.OFFER,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.OFFER]: [
    ApplicationStatus.INTERVIEW,
    ApplicationStatus.HIRED,
    ApplicationStatus.REJECTED,
  ],
  [ApplicationStatus.HIRED]: [],
  [ApplicationStatus.REJECTED]: [],
};

export function getAllowedApplicationStageTransitions(
  stage: ApplicationStatus,
): readonly ApplicationStatus[] {
  return APPLICATION_STAGE_TRANSITIONS[stage];
}

export function canTransitionApplicationStage(
  fromStage: ApplicationStatus,
  toStage: ApplicationStatus,
) {
  if (fromStage === toStage) {
    return true;
  }

  return APPLICATION_STAGE_TRANSITIONS[fromStage].includes(toStage);
}
