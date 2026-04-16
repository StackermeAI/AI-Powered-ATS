export class ApplyToJobDto {
  jobId!: string;
  candidateId!: string;
  source?: string | null;
  score?: number | null;
}
