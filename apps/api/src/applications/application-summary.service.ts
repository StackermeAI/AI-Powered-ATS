import { Injectable } from "@nestjs/common";
import {
  SummaryService,
  type CandidateScoreResult,
  type ResumeParseResult,
} from "@ai-powered-ats/ai";

type ParsedJobForSummary = {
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
export class ApplicationSummaryService {
  private readonly summaryService = new SummaryService();

  async generateSummary(input: {
    parsedJob: ParsedJobForSummary;
    parsedResume: ResumeParseResult;
    scoreResult: CandidateScoreResult;
  }) {
    return this.summaryService.generateRecruiterSummary({
      parsedJob: JSON.stringify(input.parsedJob, null, 2),
      parsedResume: JSON.stringify(input.parsedResume, null, 2),
      scoreResult: JSON.stringify(input.scoreResult, null, 2),
    });
  }
}
