import type { JsonSchema } from "../utils/json-schema";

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

export const resumeSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["fullName", "email", "phone", "location", "summary", "skills", "experience", "education"],
  properties: {
    fullName: { type: "string" },
    email: { type: ["string", "null"] },
    phone: { type: ["string", "null"] },
    location: { type: ["string", "null"] },
    summary: { type: ["string", "null"] },
    skills: {
      type: "array",
      items: { type: "string" },
    },
    experience: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["company", "title", "startDate", "endDate", "highlights"],
        properties: {
          company: { type: "string" },
          title: { type: "string" },
          startDate: { type: ["string", "null"] },
          endDate: { type: ["string", "null"] },
          highlights: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
    },
    education: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["institution", "degree", "field", "graduationYear"],
        properties: {
          institution: { type: "string" },
          degree: { type: "string" },
          field: { type: ["string", "null"] },
          graduationYear: { type: ["string", "null"] },
        },
      },
    },
  },
};
