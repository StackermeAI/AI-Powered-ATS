import { Injectable } from "@nestjs/common";
import { ScoringService, type CandidateScoreResult, type ResumeParseResult } from "@ai-powered-ats/ai";

type ParsedJobForScoring = {
  title: string;
  department: string | null;
  location: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  requiredSkills: string[];
  preferredSkills: string[];
  description: string;
};

@Injectable()
export class ApplicationScoringService {
  private readonly scoringService = new ScoringService();

  async scoreApplication(input: {
    parsedJob: ParsedJobForScoring;
    parsedResume: ResumeParseResult;
  }): Promise<CandidateScoreResult> {
    return this.scoringService.scoreCandidate({
      parsedJob: JSON.stringify(input.parsedJob, null, 2),
      parsedResume: JSON.stringify(input.parsedResume, null, 2),
    });
  }
}
