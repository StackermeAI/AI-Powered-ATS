import { scoreSchema } from "../schemas/score.schema";
import { stringifySchema } from "../utils/json-schema";

type CandidateScorePromptInput = {
  parsedJob: string;
  parsedResume: string;
};

export function buildCandidateScorePrompt(input: CandidateScorePromptInput) {
  return [
    {
      role: "system",
      content:
        "You compare parsed resume data with parsed job data for recruiters. Return valid JSON only and keep reasoning concise.",
    },
    {
      role: "user",
      content: [
        "Score the candidate against the role using this schema exactly:",
        stringifySchema(scoreSchema),
        "Parsed job data:",
        input.parsedJob,
        "Parsed resume data:",
        input.parsedResume,
      ].join("\n\n"),
    },
  ] as const;
}
