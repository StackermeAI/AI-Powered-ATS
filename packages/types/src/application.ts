export type ApplicationStatus =
  | "APPLIED"
  | "SCREENING"
  | "INTERVIEW"
  | "OFFER"
  | "REJECTED"
  | "HIRED";

export type InterviewStatus = "SCHEDULED" | "COMPLETED" | "CANCELLED";

export type Application = {
  id: string;
  jobId: string;
  candidateId: string;
  status: ApplicationStatus;
  score: number | null;
  source: string | null;
  appliedAt: string;
  updatedAt: string;
};

export type Interview = {
  id: string;
  applicationId: string;
  status: InterviewStatus;
  scheduledAt: string;
  feedback: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Note = {
  id: string;
  content: string;
  authorId: string;
  candidateId: string | null;
  applicationId: string | null;
  createdAt: string;
  updatedAt: string;
};
