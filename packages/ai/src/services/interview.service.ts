import { DEFAULT_OPENAI_MODEL, getOpenAIClient } from "../client/openai.client";
import { buildInterviewGeneratePrompt } from "../prompts/interview.generate";
import type { InterviewPlan } from "../schemas/interview.schema";
import { parseJsonResponse } from "../utils/parse-json";

type InterviewPlanInput = {
  jobSummary: string;
  candidateSummary: string;
};

export class InterviewService {
  async generatePlan(input: InterviewPlanInput): Promise<InterviewPlan> {
    const client = getOpenAIClient();
    const messages = buildInterviewGeneratePrompt(input);

    const response = await client.responses.create({
      model: DEFAULT_OPENAI_MODEL,
      input: messages.map((message) => `${message.role.toUpperCase()}: ${message.content}`).join("\n\n"),
    });

    return parseJsonResponse<InterviewPlan>(response.output_text);
  }
}
