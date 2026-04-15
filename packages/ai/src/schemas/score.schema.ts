import type { JsonSchema } from "../utils/json-schema";

export type CandidateScoreResult = {
  overallScore: number;
  recommendation: "strong_yes" | "yes" | "maybe" | "no";
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  risks: string[];
  summary: string;
};

export const scoreSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "overallScore",
    "recommendation",
    "matchedSkills",
    "missingSkills",
    "strengths",
    "risks",
    "summary",
  ],
  properties: {
    overallScore: {
      type: "number",
      minimum: 0,
      maximum: 100,
    },
    recommendation: {
      type: "string",
      enum: ["strong_yes", "yes", "maybe", "no"],
    },
    matchedSkills: {
      type: "array",
      items: { type: "string" },
    },
    missingSkills: {
      type: "array",
      items: { type: "string" },
    },
    strengths: {
      type: "array",
      items: { type: "string" },
    },
    risks: {
      type: "array",
      items: { type: "string" },
    },
    summary: { type: "string" },
  },
};
