import type {
  Candidate,
  CandidateProfile,
  CreateCandidateInput,
  Resume,
} from "../../../packages/types/src/candidate";

export type { Candidate, CandidateProfile, CreateCandidateInput, Resume };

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

export function normalizeCandidateProfile(candidate: CandidateProfile): CandidateProfile {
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

export function normalizeCandidateProfiles(candidates: CandidateProfile[]) {
  return sortCandidates(candidates.map((candidate) => normalizeCandidateProfile(candidate)));
}
