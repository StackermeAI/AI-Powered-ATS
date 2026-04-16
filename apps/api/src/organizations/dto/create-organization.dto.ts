export class CreateOrganizationDto {
  name!: string;
  slug?: string;
  ownerName?: string | null;
  ownerEmail!: string;
  ownerPassword!: string;
}
