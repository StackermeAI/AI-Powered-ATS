import { DEFAULT_OPENAI_MODEL, getOpenAIClient } from "../client/openai.client";
import { buildJobParsePrompt } from "../prompts/job.parse";
import type { JobParseResult } from "../schemas/job.schema";
import { parseJsonResponse } from "../utils/parse-json";

export class JobService {
  async parseJobDescription(jobDescription: string): Promise<JobParseResult> {
    const client = getOpenAIClient();
    const messages = buildJobParsePrompt(jobDescription);

    const response = await client.responses.create({
      model: DEFAULT_OPENAI_MODEL,
      input: messages.map((message) => `${message.role.toUpperCase()}: ${message.content}`).join("\n\n"),
    });

    return parseJsonResponse<JobParseResult>(response.output_text);
  }
}
