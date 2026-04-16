export class CreateCandidateDto {
  fullName!: string;
  email!: string;
  phone?: string | null;
  headline?: string | null;
}
