import { requestStructuredResponse } from "../client/openai-request.helper";
import { buildInterviewGeneratePrompt } from "../prompts/interview.generate";
import type { InterviewPlan } from "../schemas/interview.schema";

type InterviewPlanInput = {
  parsedJob: string;
  parsedResume: string;
};

export class InterviewService {
  async generatePlan(input: InterviewPlanInput): Promise<InterviewPlan> {
    return requestStructuredResponse<InterviewPlan>({
      operation: "interview.generate",
      messages: buildInterviewGeneratePrompt(input),
    });
  }
}
