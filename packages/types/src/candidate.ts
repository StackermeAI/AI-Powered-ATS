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
  extractedText: string | null;
  createdAt: string;
};

export type CandidateProfile = Candidate & {
  resumes?: Resume[];
};

export type CreateCandidateInput = {
  fullName: string;
  email: string;
  phone?: string | null;
  headline?: string | null;
};
