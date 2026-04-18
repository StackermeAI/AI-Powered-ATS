import { EmbeddingService } from "./embedding.service";
import { InterviewService } from "./interview.service";
import { JobService } from "./job.service";
import { ResumeService } from "./resume.service";
import { ScoringService } from "./scoring.service";

export class AiService {
  readonly embeddings = new EmbeddingService();
  readonly interviews = new InterviewService();
  readonly jobs = new JobService();
  readonly resumes = new ResumeService();
  readonly scoring = new ScoringService();
}
