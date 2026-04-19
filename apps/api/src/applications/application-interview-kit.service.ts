import { Injectable } from "@nestjs/common";
import { InterviewService, type InterviewPlan, type ResumeParseResult } from "@ai-powered-ats/ai";

type ParsedJobForInterviewKit = {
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
export class ApplicationInterviewKitService {
  private readonly interviewService = new InterviewService();

  async generateInterviewKit(input: {
    parsedJob: ParsedJobForInterviewKit;
    parsedResume: ResumeParseResult;
  }): Promise<InterviewPlan> {
    return this.interviewService.generatePlan({
      parsedJob: JSON.stringify(input.parsedJob, null, 2),
      parsedResume: JSON.stringify(input.parsedResume, null, 2),
    });
  }
}
