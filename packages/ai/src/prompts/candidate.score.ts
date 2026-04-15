import { scoreSchema } from "../schemas/score.schema";
import { stringifySchema } from "../utils/json-schema";

type CandidateScorePromptInput = {
  jobSummary: string;
  candidateSummary: string;
};

export function buildCandidateScorePrompt(input: CandidateScorePromptInput) {
  return [
    {
      role: "system",
      content:
        "You evaluate candidate-job fit for recruiters. Return valid JSON only and keep reasoning concise.",
    },
    {
      role: "user",
      content: [
        "Score the candidate against the role using this schema exactly:",
        stringifySchema(scoreSchema),
        "Job summary:",
        input.jobSummary,
        "Candidate summary:",
        input.candidateSummary,
      ].join("\n\n"),
    },
  ] as const;
}
