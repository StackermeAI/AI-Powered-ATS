export class PublicApplyDto {
  jobId!: string;
  fullName!: string;
  email!: string;
  phone?: string | null;
  headline?: string | null;
  source?: string | null;
}
