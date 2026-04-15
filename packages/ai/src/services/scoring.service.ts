import { DEFAULT_OPENAI_MODEL, getOpenAIClient } from "../client/openai.client";
import { buildCandidateScorePrompt } from "../prompts/candidate.score";
import type { CandidateScoreResult } from "../schemas/score.schema";
import { parseJsonResponse } from "../utils/parse-json";

type ScoreCandidateInput = {
  jobSummary: string;
  candidateSummary: string;
};

export class ScoringService {
  async scoreCandidate(input: ScoreCandidateInput): Promise<CandidateScoreResult> {
    const client = getOpenAIClient();
    const messages = buildCandidateScorePrompt(input);

    const response = await client.responses.create({
      model: DEFAULT_OPENAI_MODEL,
      input: messages.map((message) => `${message.role.toUpperCase()}: ${message.content}`).join("\n\n"),
    });

    return parseJsonResponse<CandidateScoreResult>(response.output_text);
  }
}
