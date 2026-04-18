import { requestStructuredResponse } from "../client/openai-request.helper";
import { buildResumeParsePrompt } from "../prompts/resume.parse";
import type { ResumeParseResult } from "../schemas/resume.schema";

export class ResumeService {
  async parseResume(resumeText: string): Promise<ResumeParseResult> {
    return requestStructuredResponse<ResumeParseResult>({
      operation: "resume.parse",
      messages: buildResumeParsePrompt(resumeText),
    });
  }
}
