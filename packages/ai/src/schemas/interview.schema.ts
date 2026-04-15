import type { JsonSchema } from "../utils/json-schema";

export type InterviewPlan = {
  opening: string;
  focusAreas: string[];
  questions: Array<{
    question: string;
    competency: string;
    rationale: string;
  }>;
  scorecard: Array<{
    competency: string;
    whatGoodLooksLike: string;
  }>;
};

export const interviewSchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["opening", "focusAreas", "questions", "scorecard"],
  properties: {
    opening: { type: "string" },
    focusAreas: {
      type: "array",
      items: { type: "string" },
    },
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["question", "competency", "rationale"],
        properties: {
          question: { type: "string" },
          competency: { type: "string" },
          rationale: { type: "string" },
        },
      },
    },
    scorecard: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["competency", "whatGoodLooksLike"],
        properties: {
          competency: { type: "string" },
          whatGoodLooksLike: { type: "string" },
        },
      },
    },
  },
};
