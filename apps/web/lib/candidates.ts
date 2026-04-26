import type {
  Candidate,
  CandidateProfile,
  CreateCandidateInput,
  Resume,
} from "../../../packages/types/src/candidate";

import { LOCAL_ORGANIZATION_ID } from "./jobs";

export type { Candidate, CandidateProfile, CreateCandidateInput, Resume };

export const CANDIDATES_STORAGE_KEY = "ats-dashboard-candidates";
const LEGACY_CANDIDATE_IDS = new Set([
  "candidate-rina-solis",
  "candidate-elliot-tan",
  "candidate-khadija-noor",
  "candidate-mateo-vargas",
]);

const dateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function sortCandidates(candidates: CandidateProfile[]) {
  return [...candidates].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

export function formatCandidateDate(timestamp: string) {
  return dateFormatter.format(new Date(timestamp));
}

export function formatCandidateRelativeUpdate(timestamp: string) {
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

  return `Updated ${formatCandidateDate(timestamp)}`;
}

export function readCandidatesFromStorage() {
  if (typeof window === "undefined") {
    return [];
  }

  const rawValue = window.localStorage.getItem(CANDIDATES_STORAGE_KEY);

  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue) as CandidateProfile[];

    if (!Array.isArray(parsed)) {
      window.localStorage.removeItem(CANDIDATES_STORAGE_KEY);
      return [];
    }

    const candidates = parsed
      .filter((candidate) => !LEGACY_CANDIDATE_IDS.has(candidate.id))
      .map((candidate) => normalizeCandidateProfile(candidate));

    if (candidates.length !== parsed.length) {
      window.localStorage.setItem(CANDIDATES_STORAGE_KEY, JSON.stringify(sortCandidates(candidates)));
    }

    return sortCandidates(candidates);
  } catch {
    window.localStorage.removeItem(CANDIDATES_STORAGE_KEY);
    return [];
  }
}

function normalizeOptionalText(value?: string | null) {
  const trimmedValue = value?.trim();
  return trimmedValue ? trimmedValue : null;
}

function normalizeResume(resume: Resume, index: number, resumesLength: number): Resume {
  const mimeType = resume.mimeType ?? "application/octet-stream";
  const canPreview =
    resume.canPreview ?? mimeType === "application/pdf";
  const fileUrl = resume.fileUrl ?? `/api/uploads/resumes/${resume.id}/file`;

  return {
    ...resume,
    applicationId: resume.applicationId ?? null,
    previewUrl: canPreview
      ? (resume.previewUrl ?? fileUrl.replace(/\/file$/, "/preview"))
      : null,
    canPreview,
    storagePath: resume.storagePath ?? "",
    mimeType,
    fileSizeBytes: resume.fileSizeBytes ?? 0,
    version: resume.version ?? Math.max(1, resumesLength - index),
    isCurrent: resume.isCurrent ?? index === 0,
    parseStatus: resume.parseStatus ?? "COMPLETED",
    parseError: resume.parseError ?? null,
    parseStartedAt: resume.parseStartedAt ?? resume.createdAt,
    parseCompletedAt: resume.parseCompletedAt ?? resume.createdAt,
    extractedText: resume.extractedText ?? null,
    parsedData: resume.parsedData ?? null,
  };
}

function normalizeCandidateProfile(candidate: CandidateProfile): CandidateProfile {
  const normalizedResumes = [...(candidate.resumes ?? [])]
    .map((resume, index, resumes) => normalizeResume(resume, index, resumes.length))
    .sort((left, right) => {
      if (left.isCurrent !== right.isCurrent) {
        return left.isCurrent ? -1 : 1;
      }

      if (left.version !== right.version) {
        return right.version - left.version;
      }

      return new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
    });
  const currentResume = normalizedResumes.find((resume) => resume.isCurrent) ?? normalizedResumes[0] ?? null;

  return {
    ...candidate,
    resumes: normalizedResumes,
    currentResume,
  };
}

function writeCandidatesToStorage(candidates: CandidateProfile[]) {
  const nextCandidates = sortCandidates(candidates.map((candidate) => normalizeCandidateProfile(candidate)));
  window.localStorage.setItem(CANDIDATES_STORAGE_KEY, JSON.stringify(nextCandidates));
  return nextCandidates;
}

export function createCandidateInStorage(input: CreateCandidateInput) {
  const candidates = readCandidatesFromStorage();
  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();

  if (!fullName) {
    throw new Error("A candidate name is required.");
  }

  if (!email) {
    throw new Error("A candidate email is required.");
  }

  const existingEmail = candidates.some((candidate) => candidate.email.toLowerCase() === email);

  if (existingEmail) {
    throw new Error("A candidate with this email already exists in the local workspace.");
  }

  const now = new Date().toISOString();
  const newCandidate: CandidateProfile = {
    id: typeof crypto !== "undefined" ? crypto.randomUUID() : `candidate-${Date.now()}`,
    organizationId: LOCAL_ORGANIZATION_ID,
    fullName,
    email,
    phone: normalizeOptionalText(input.phone),
    headline: normalizeOptionalText(input.headline),
    createdAt: now,
    updatedAt: now,
    resumes: [],
    currentResume: null,
  };

  writeCandidatesToStorage([newCandidate, ...candidates]);
  return newCandidate;
}
