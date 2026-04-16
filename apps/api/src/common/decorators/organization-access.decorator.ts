import { SetMetadata } from "@nestjs/common";

import { ORGANIZATION_ACCESS_KEY } from "../../auth/auth.constants";

export type OrganizationAccessOptions = {
  paramKey?: string;
};

export const OrganizationAccess = (options?: OrganizationAccessOptions) =>
  SetMetadata(ORGANIZATION_ACCESS_KEY, options ?? {});
