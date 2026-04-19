export type ResumeParseResult = {
  fullName: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  summary: string | null;
  skills: string[];
  experience: Array<{
    company: string;
    title: string;
    startDate: string | null;
    endDate: string | null;
    highlights: string[];
  }>;
  education: Array<{
    institution: string;
    degree: string;
    field: string | null;
    graduationYear: string | null;
  }>;
};

export type JobParseResult = {
  title: string;
  department: string | null;
  location: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  summary: string;
  responsibilities: string[];
  requiredSkills: string[];
  preferredSkills: string[];
};

export type CandidateScoreResult = {
  overallScore: number;
  recommendation: "strong_yes" | "yes" | "maybe" | "no";
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  gaps: string[];
  recommendationSummary: string;
};

export type RecruiterSummaryResult = {
  recruiterSummary: string;
};

export type InterviewQuestionCategory = "technical" | "behavioral";

export type InterviewPlan = {
  opening: string;
  focusAreas: string[];
  questions: Array<{
    category: InterviewQuestionCategory;
    question: string;
    competency: string;
    rationale: string;
  }>;
  scorecard: Array<{
    competency: string;
    whatGoodLooksLike: string;
  }>;
};
