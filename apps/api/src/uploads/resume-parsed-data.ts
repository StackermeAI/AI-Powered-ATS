import type { ResumeParseResult } from "@ai-powered-ats/ai";

export type ResumeParseStatus =
  | "PENDING_UPLOAD"
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED";

type ResumeParseState = {
  completedAt: string | null;
  error: string | null;
  startedAt: string | null;
  status: ResumeParseStatus;
};

type StoredResumeParseEnvelope = {
  _meta: ResumeParseState;
  data?: ResumeParseResult | null;
};

const RESUME_PARSE_STATUSES: ResumeParseStatus[] = [
  "PENDING_UPLOAD",
  "QUEUED",
  "PROCESSING",
  "COMPLETED",
  "FAILED",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isResumeParseResult(value: unknown): value is ResumeParseResult {
  if (!isRecord(value)) {
    return false;
  }

  const experience = value.experience;
  const education = value.education;

  return (
    typeof value.fullName === "string"
    && (typeof value.email === "string" || value.email === null)
    && (typeof value.phone === "string" || value.phone === null)
    && (typeof value.location === "string" || value.location === null)
    && (typeof value.summary === "string" || value.summary === null)
    && isStringArray(value.skills)
    && Array.isArray(experience)
    && experience.every(
      (entry) =>
        isRecord(entry)
        && typeof entry.company === "string"
        && typeof entry.title === "string"
        && (typeof entry.startDate === "string" || entry.startDate === null)
        && (typeof entry.endDate === "string" || entry.endDate === null)
        && isStringArray(entry.highlights),
    )
    && Array.isArray(education)
    && education.every(
      (entry) =>
        isRecord(entry)
        && typeof entry.institution === "string"
        && typeof entry.degree === "string"
        && (typeof entry.field === "string" || entry.field === null)
        && (typeof entry.graduationYear === "string" || entry.graduationYear === null),
    )
  );
}

function normalizeOptionalTimestamp(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function normalizeOptionalError(value: unknown) {
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

function normalizeStatus(value: unknown): ResumeParseStatus | null {
  return typeof value === "string" && RESUME_PARSE_STATUSES.includes(value as ResumeParseStatus)
    ? (value as ResumeParseStatus)
    : null;
}

function isStoredResumeParseEnvelope(value: unknown): value is StoredResumeParseEnvelope {
  if (!isRecord(value) || !isRecord(value._meta)) {
    return false;
  }

  return normalizeStatus(value._meta.status) !== null;
}

export function parseStoredResumeData(value: unknown): ResumeParseResult | null {
  if (isStoredResumeParseEnvelope(value)) {
    return isResumeParseResult(value.data) ? value.data : null;
  }

  return isResumeParseResult(value) ? value : null;
}

export function parseStoredResumeParseState(value: unknown): ResumeParseState {
  if (isStoredResumeParseEnvelope(value)) {
    return {
      completedAt: normalizeOptionalTimestamp(value._meta.completedAt),
      error: normalizeOptionalError(value._meta.error),
      startedAt: normalizeOptionalTimestamp(value._meta.startedAt),
      status: normalizeStatus(value._meta.status) ?? "QUEUED",
    };
  }

  if (isResumeParseResult(value)) {
    return {
      completedAt: null,
      error: null,
      startedAt: null,
      status: "COMPLETED",
    };
  }

  return {
    completedAt: null,
    error: null,
    startedAt: null,
    status: "QUEUED",
  };
}

export function createStoredResumeParseState(
  status: ResumeParseStatus,
  options?: {
    completedAt?: string | null;
    data?: ResumeParseResult | null;
    error?: string | null;
    startedAt?: string | null;
  },
): StoredResumeParseEnvelope {
  return {
    _meta: {
      completedAt: options?.completedAt ?? null,
      error: options?.error ?? null,
      startedAt: options?.startedAt ?? null,
      status,
    },
    ...(options?.data ? { data: options.data } : {}),
  };
}
