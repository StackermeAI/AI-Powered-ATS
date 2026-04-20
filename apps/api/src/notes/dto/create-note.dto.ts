export class CreateNoteDto {
  content!: string;
  candidateId?: string | null;
  applicationId?: string | null;
  parentId?: string | null;
  isInternal?: boolean;
}
