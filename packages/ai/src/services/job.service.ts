import { requestStructuredResponse } from "../client/openai-request.helper";
import { buildJobParsePrompt } from "../prompts/job.parse";
import type { JobParseResult } from "../schemas/job.schema";

export class JobService {
  async parseJobDescription(jobDescription: string): Promise<JobParseResult> {
    return requestStructuredResponse<JobParseResult>({
      operation: "job.parse",
      messages: buildJobParsePrompt(jobDescription),
    });
  }
}
