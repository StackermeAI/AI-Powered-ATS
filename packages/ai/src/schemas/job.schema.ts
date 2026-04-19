import type { JsonSchema } from "../utils/json-schema";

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

export const jobSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "title",
    "department",
    "location",
    "employmentType",
    "experienceLevel",
    "summary",
    "responsibilities",
    "requiredSkills",
    "preferredSkills",
  ],
  properties: {
    title: { type: "string" },
    department: { type: ["string", "null"] },
    location: { type: ["string", "null"] },
    employmentType: { type: ["string", "null"] },
    experienceLevel: { type: ["string", "null"] },
    summary: { type: "string" },
    responsibilities: {
      type: "array",
      items: { type: "string" },
    },
    requiredSkills: {
      type: "array",
      items: { type: "string" },
    },
    preferredSkills: {
      type: "array",
      items: { type: "string" },
    },
  },
};
