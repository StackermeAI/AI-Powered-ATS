import type { JsonSchema } from "../utils/json-schema";

export type InterviewQuestionCategory = "technical" | "behavioral";

export type InterviewPlan = {
  opening: string;
  focusAreas: string[];
  questions: Array<{
    category: InterviewQuestionCategory;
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
        required: ["category", "question", "competency", "rationale"],
        properties: {
          category: {
            type: "string",
            enum: ["technical", "behavioral"],
          },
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
