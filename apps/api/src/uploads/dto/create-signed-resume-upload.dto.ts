export class CreateSignedResumeUploadDto {
  fileName!: string;
  mimeType!: string;
  fileSizeBytes!: number;
  applicationId?: string;
}
