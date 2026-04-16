export class UpdateJobDto {
  title?: string;
  slug?: string;
  department?: string | null;
  location?: string | null;
  employmentType?: string | null;
  description?: string;
}
