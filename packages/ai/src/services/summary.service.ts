import { requestStructuredResponse } from "../client/openai-request.helper";
import { buildRecruiterSummaryPrompt } from "../prompts/application.summary";
import type { RecruiterSummaryResult } from "../schemas/summary.schema";

type RecruiterSummaryInput = {
  parsedJob: string;
  parsedResume: string;
  scoreResult: string;
};

export class SummaryService {
  async generateRecruiterSummary(
    input: RecruiterSummaryInput,
  ): Promise<RecruiterSummaryResult> {
    return requestStructuredResponse<RecruiterSummaryResult>({
      operation: "application.summary",
      messages: buildRecruiterSummaryPrompt(input),
    });
  }
}
