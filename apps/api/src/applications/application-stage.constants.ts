import { ApplicationStatus } from "@ai-powered-ats/db";

export type ApplicationStageDefinition = {
  key: ApplicationStatus;
  label: string;
  order: number;
  terminal: boolean;
};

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
