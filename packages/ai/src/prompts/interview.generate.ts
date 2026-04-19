import { interviewSchema } from "../schemas/interview.schema";
import { stringifySchema } from "../utils/json-schema";

type InterviewPromptInput = {
  parsedJob: string;
  parsedResume: string;
};

export function buildInterviewGeneratePrompt(input: InterviewPromptInput) {
  return [
    {
      role: "system",
      content: [
        "You create structured interview plans for hiring teams.",
        "Return valid JSON only.",
        "Include a balanced set of technical and behavioral questions.",
        "Use the question category field to label each question as technical or behavioral.",
      ].join(" "),
    },
    {
      role: "user",
      content: [
        "Generate an interview plan using this schema exactly:",
        stringifySchema(interviewSchema),
        "Parsed job data:",
        input.parsedJob,
        "Parsed candidate resume data:",
        input.parsedResume,
      ].join("\n\n"),
    },
  ] as const;
}
