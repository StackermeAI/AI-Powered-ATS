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
  fileName: string;
  fileUrl: string;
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
