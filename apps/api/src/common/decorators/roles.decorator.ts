import { SetMetadata } from "@nestjs/common";
import type { UserRole } from "@ai-powered-ats/db";

import { ROLES_KEY } from "../../auth/auth.constants";

export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
