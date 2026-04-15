import { DEFAULT_OPENAI_MODEL, getOpenAIClient } from "../client/openai.client";
import { buildResumeParsePrompt } from "../prompts/resume.parse";
import type { ResumeParseResult } from "../schemas/resume.schema";
import { parseJsonResponse } from "../utils/parse-json";

export class ResumeService {
  async parseResume(resumeText: string): Promise<ResumeParseResult> {
    const client = getOpenAIClient();
    const messages = buildResumeParsePrompt(resumeText);

    const response = await client.responses.create({
      model: DEFAULT_OPENAI_MODEL,
      input: messages.map((message) => `${message.role.toUpperCase()}: ${message.content}`).join("\n\n"),
    });

    return parseJsonResponse<ResumeParseResult>(response.output_text);
  }
}
