import type { JsonSchema } from "../utils/json-schema";

export type CandidateScoreResult = {
  overallScore: number;
  recommendation: "strong_yes" | "yes" | "maybe" | "no";
  matchedSkills: string[];
  missingSkills: string[];
  strengths: string[];
  gaps: string[];
  recommendationSummary: string;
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
    "gaps",
    "recommendationSummary",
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
    gaps: {
      type: "array",
      items: { type: "string" },
    },
    recommendationSummary: { type: "string" },
  },
};
