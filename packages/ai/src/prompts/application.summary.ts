import { summarySchema } from "../schemas/summary.schema";
import { stringifySchema } from "../utils/json-schema";

type RecruiterSummaryPromptInput = {
  parsedJob: string;
  parsedResume: string;
  scoreResult: string;
};

export function buildRecruiterSummaryPrompt(input: RecruiterSummaryPromptInput) {
  return [
    {
      role: "system",
      content: [
        "You write concise recruiter-facing application summaries.",
        "Return valid JSON only.",
        "Keep the summary to 2-4 sentences in plain English with no bullets or markdown.",
        "Explain fit, key strengths, and the most important gaps or risks.",
      ].join(" "),
    },
    {
      role: "user",
      content: [
        "Summarize this candidate for a recruiter using this schema exactly:",
        stringifySchema(summarySchema),
        "Parsed job data:",
        input.parsedJob,
        "Parsed resume data:",
        input.parsedResume,
        "Candidate score data:",
        input.scoreResult,
      ].join("\n\n"),
    },
  ] as const;
}
