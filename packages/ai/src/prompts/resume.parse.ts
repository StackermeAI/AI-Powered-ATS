import { resumeSchema } from "../schemas/resume.schema";
import { stringifySchema } from "../utils/json-schema";

export function buildResumeParsePrompt(resumeText: string) {
  return [
    {
      role: "system",
      content:
        "You extract structured resume data for an applicant tracking system. Return valid JSON only.",
    },
    {
      role: "user",
      content: [
        "Convert the following resume into JSON that matches this schema exactly:",
        stringifySchema(resumeSchema),
        "Resume:",
        resumeText,
      ].join("\n\n"),
    },
  ] as const;
}
