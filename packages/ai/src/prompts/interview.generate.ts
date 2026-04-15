import { interviewSchema } from "../schemas/interview.schema";
import { stringifySchema } from "../utils/json-schema";

type InterviewPromptInput = {
  jobSummary: string;
  candidateSummary: string;
};

export function buildInterviewGeneratePrompt(input: InterviewPromptInput) {
  return [
    {
      role: "system",
      content:
        "You create structured interview plans for hiring teams. Return valid JSON only.",
    },
    {
      role: "user",
      content: [
        "Generate an interview plan using this schema exactly:",
        stringifySchema(interviewSchema),
        "Job summary:",
        input.jobSummary,
        "Candidate summary:",
        input.candidateSummary,
      ].join("\n\n"),
    },
  ] as const;
}
