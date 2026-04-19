import type { ResumeParseResult } from "./ai";

export type Candidate = {
  id: string;
  organizationId: string;
  fullName: string;
  email: string;
  phone: string | null;
  headline: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Resume = {
  id: string;
  candidateId: string;
  applicationId: string | null;
  fileName: string;
  fileUrl: string;
  previewUrl: string | null;
  canPreview: boolean;
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  version: number;
  isCurrent: boolean;
  extractedText: string | null;
  parsedData: ResumeParseResult | null;
  createdAt: string;
};

export type CandidateProfile = Candidate & {
  resumes?: Resume[];
  currentResume?: Resume | null;
};

export type CreateCandidateInput = {
  fullName: string;
  email: string;
  phone?: string | null;
  headline?: string | null;
};
