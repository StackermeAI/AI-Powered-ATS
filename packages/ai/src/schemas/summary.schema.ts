import type { JsonSchema } from "../utils/json-schema";

export type RecruiterSummaryResult = {
  recruiterSummary: string;
};

export const summarySchema: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["recruiterSummary"],
  properties: {
    recruiterSummary: { type: "string" },
  },
};
