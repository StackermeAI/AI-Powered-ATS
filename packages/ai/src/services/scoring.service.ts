import { requestStructuredResponse } from "../client/openai-request.helper";
import { buildCandidateScorePrompt } from "../prompts/candidate.score";
import type { CandidateScoreResult } from "../schemas/score.schema";

type ScoreCandidateInput = {
  jobSummary: string;
  candidateSummary: string;
};

export class ScoringService {
  async scoreCandidate(input: ScoreCandidateInput): Promise<CandidateScoreResult> {
    return requestStructuredResponse<CandidateScoreResult>({
      operation: "candidate.score",
      messages: buildCandidateScorePrompt(input),
    });
  }
}
