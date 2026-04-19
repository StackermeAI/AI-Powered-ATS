import { jobSchema } from "../schemas/job.schema";
import { stringifySchema } from "../utils/json-schema";

export function buildJobParsePrompt(jobDescription: string) {
  return [
    {
      role: "system",
      content:
        "You extract structured hiring data from job descriptions, especially required skills, preferred skills, and experience level. Return valid JSON only.",
    },
    {
      role: "user",
      content: [
        "Convert the following job description into JSON that matches this schema exactly:",
        stringifySchema(jobSchema),
        "Job description:",
        jobDescription,
      ].join("\n\n"),
    },
  ] as const;
}
