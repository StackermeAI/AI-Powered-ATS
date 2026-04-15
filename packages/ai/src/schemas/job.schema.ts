import type { JsonSchema } from "../utils/json-schema";

export type JobParseResult = {
  title: string;
  department: string | null;
  location: string | null;
  employmentType: string | null;
  seniority: string | null;
  summary: string;
  responsibilities: string[];
  requirements: string[];
  preferredSkills: string[];
};

export const jobSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "title",
    "department",
    "location",
    "employmentType",
    "seniority",
    "summary",
    "responsibilities",
    "requirements",
    "preferredSkills",
  ],
  properties: {
    title: { type: "string" },
    department: { type: ["string", "null"] },
    location: { type: ["string", "null"] },
    employmentType: { type: ["string", "null"] },
    seniority: { type: ["string", "null"] },
    summary: { type: "string" },
    responsibilities: {
      type: "array",
      items: { type: "string" },
    },
    requirements: {
      type: "array",
      items: { type: "string" },
    },
    preferredSkills: {
      type: "array",
      items: { type: "string" },
    },
  },
};
