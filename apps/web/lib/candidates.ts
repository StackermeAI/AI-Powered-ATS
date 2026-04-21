import type {
  Candidate,
  CandidateProfile,
  CreateCandidateInput,
  Resume,
} from "../../../packages/types/src/candidate";

import { DEMO_ORGANIZATION_ID } from "./jobs";

export type { Candidate, CandidateProfile, CreateCandidateInput, Resume };

export const CANDIDATES_STORAGE_KEY = "ats-dashboard-candidates";

const completedResumeState = {
  parseStatus: "COMPLETED" as const,
  parseError: null,
  parseStartedAt: null,
  parseCompletedAt: null,
};

const dateFormatter = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const demoCandidates: CandidateProfile[] = [
  {
    id: "candidate-rina-solis",
    organizationId: DEMO_ORGANIZATION_ID,
    fullName: "Rina Solis",
    email: "rina.solis@example.com",
    phone: "+1 (415) 555-0184",
    headline: "Senior Product Designer focused on design systems and recruiter tooling",
    createdAt: "2026-04-11T09:15:00.000Z",
    updatedAt: "2026-04-16T05:40:00.000Z",
    resumes: [
      {
        ...completedResumeState,
        id: "resume-rina-portfolio",
        candidateId: "candidate-rina-solis",
        applicationId: "application-rina-platform",
        fileName: "rina-solis-portfolio.pdf",
        fileUrl: "/api/uploads/resumes/resume-rina-portfolio/file",
        previewUrl: "/api/uploads/resumes/resume-rina-portfolio/preview",
        canPreview: true,
        storagePath: "demo-org/candidate-rina-solis/resume-rina-portfolio.pdf",
        mimeType: "application/pdf",
        fileSizeBytes: 245760,
        version: 1,
        isCurrent: true,
        extractedText: "Led platform design programs, hiring workflow redesign, and design system adoption.",
        parsedData: null,
        createdAt: "2026-04-11T09:20:00.000Z",
      },
    ],
    currentResume: {
      ...completedResumeState,
      id: "resume-rina-portfolio",
      candidateId: "candidate-rina-solis",
      applicationId: "application-rina-platform",
      fileName: "rina-solis-portfolio.pdf",
      fileUrl: "/api/uploads/resumes/resume-rina-portfolio/file",
      previewUrl: "/api/uploads/resumes/resume-rina-portfolio/preview",
      canPreview: true,
      storagePath: "demo-org/candidate-rina-solis/resume-rina-portfolio.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 245760,
      version: 1,
      isCurrent: true,
      extractedText: "Led platform design programs, hiring workflow redesign, and design system adoption.",
      parsedData: null,
      createdAt: "2026-04-11T09:20:00.000Z",
    },
  },
  {
    id: "candidate-elliot-tan",
    organizationId: DEMO_ORGANIZATION_ID,
    fullName: "Elliot Tan",
    email: "elliot.tan@example.com",
    phone: "+94 77 555 0147",
    headline: "Full stack engineer with TypeScript, NestJS, and workflow automation depth",
    createdAt: "2026-04-10T14:05:00.000Z",
    updatedAt: "2026-04-15T12:10:00.000Z",
    resumes: [
      {
        ...completedResumeState,
        id: "resume-elliot-main",
        candidateId: "candidate-elliot-tan",
        applicationId: "application-elliot-engineer",
        fileName: "elliot-tan-resume.pdf",
        fileUrl: "/api/uploads/resumes/resume-elliot-main/file",
        previewUrl: "/api/uploads/resumes/resume-elliot-main/preview",
        canPreview: true,
        storagePath: "demo-org/candidate-elliot-tan/resume-elliot-main.pdf",
        mimeType: "application/pdf",
        fileSizeBytes: 198656,
        version: 1,
        isCurrent: true,
        extractedText: "Built internal ATS workflows, queue-backed ingestion services, and recruiter analytics dashboards.",
        parsedData: null,
        createdAt: "2026-04-10T14:10:00.000Z",
      },
    ],
    currentResume: {
      ...completedResumeState,
      id: "resume-elliot-main",
      candidateId: "candidate-elliot-tan",
      applicationId: "application-elliot-engineer",
      fileName: "elliot-tan-resume.pdf",
      fileUrl: "/api/uploads/resumes/resume-elliot-main/file",
      previewUrl: "/api/uploads/resumes/resume-elliot-main/preview",
      canPreview: true,
      storagePath: "demo-org/candidate-elliot-tan/resume-elliot-main.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 198656,
      version: 1,
      isCurrent: true,
      extractedText: "Built internal ATS workflows, queue-backed ingestion services, and recruiter analytics dashboards.",
      parsedData: null,
      createdAt: "2026-04-10T14:10:00.000Z",
    },
  },
  {
    id: "candidate-khadija-noor",
    organizationId: DEMO_ORGANIZATION_ID,
    fullName: "Khadija Noor",
    email: "khadija.noor@example.com",
    phone: null,
    headline: "Talent operations specialist with scheduling and high-volume coordination experience",
    createdAt: "2026-04-08T07:25:00.000Z",
    updatedAt: "2026-04-13T10:00:00.000Z",
    resumes: [
      {
        ...completedResumeState,
        id: "resume-khadija-ops",
        candidateId: "candidate-khadija-noor",
        applicationId: "application-khadija-ops",
        fileName: "khadija-noor-ops.pdf",
        fileUrl: "/api/uploads/resumes/resume-khadija-ops/file",
        previewUrl: "/api/uploads/resumes/resume-khadija-ops/preview",
        canPreview: true,
        storagePath: "demo-org/candidate-khadija-noor/resume-khadija-ops.pdf",
        mimeType: "application/pdf",
        fileSizeBytes: 176128,
        version: 1,
        isCurrent: true,
        extractedText: "Managed candidate communications, interview logistics, and recruiter enablement documentation.",
        parsedData: null,
        createdAt: "2026-04-08T07:40:00.000Z",
      },
    ],
    currentResume: {
      ...completedResumeState,
      id: "resume-khadija-ops",
      candidateId: "candidate-khadija-noor",
      applicationId: "application-khadija-ops",
      fileName: "khadija-noor-ops.pdf",
      fileUrl: "/api/uploads/resumes/resume-khadija-ops/file",
      previewUrl: "/api/uploads/resumes/resume-khadija-ops/preview",
      canPreview: true,
      storagePath: "demo-org/candidate-khadija-noor/resume-khadija-ops.pdf",
      mimeType: "application/pdf",
      fileSizeBytes: 176128,
      version: 1,
      isCurrent: true,
      extractedText: "Managed candidate communications, interview logistics, and recruiter enablement documentation.",
      parsedData: null,
      createdAt: "2026-04-08T07:40:00.000Z",
    },
  },
  {
    id: "candidate-mateo-vargas",
    organizationId: DEMO_ORGANIZATION_ID,
    fullName: "Mateo Vargas",
    email: "mateo.vargas@example.com",
    phone: "+34 612 555 017",
    headline: "Revenue operations leader blending process design, analytics, and GTM planning",
    createdAt: "2026-04-04T11:30:00.000Z",
    updatedAt: "2026-04-14T08:35:00.000Z",
    resumes: [],
    currentResume: null,
  },
];

function sortCandidates(candidates: CandidateProfile[]) {
  return [...candidates].sort(
    (left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime(),
  );
}

function ensureStorageSeed() {
  if (typeof window === "undefined") {
    return sortCandidates(demoCandidates.map((candidate) => normalizeCandidateProfile(candidate)));
  }

  const existing = window.localStorage.getItem(CANDIDATES_STORAGE_KEY);

  if (!existing) {
    const seededCandidates = sortCandidates(
      demoCandidates.map((candidate) => normalizeCandidateProfile(candidate)),
    );
    window.localStorage.setItem(CANDIDATES_STORAGE_KEY, JSON.stringify(seededCandidates));
    return seededCandidates;
  }

  return null;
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
  const seededCandidates = ensureStorageSeed();

  if (seededCandidates) {
    return seededCandidates;
  }

  if (typeof window === "undefined") {
    return sortCandidates(demoCandidates);
  }

  const rawValue = window.localStorage.getItem(CANDIDATES_STORAGE_KEY);

  if (!rawValue) {
    return sortCandidates(demoCandidates);
  }

  try {
    const parsed = JSON.parse(rawValue) as CandidateProfile[];

    if (!Array.isArray(parsed)) {
      return sortCandidates(demoCandidates.map((candidate) => normalizeCandidateProfile(candidate)));
    }

    return sortCandidates(parsed.map((candidate) => normalizeCandidateProfile(candidate)));
  } catch {
    const seededCandidates = sortCandidates(
      demoCandidates.map((candidate) => normalizeCandidateProfile(candidate)),
    );
    window.localStorage.setItem(CANDIDATES_STORAGE_KEY, JSON.stringify(seededCandidates));
    return seededCandidates;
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
    organizationId: DEMO_ORGANIZATION_ID,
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
