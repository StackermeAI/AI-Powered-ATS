import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { IS_PUBLIC_KEY, ORGANIZATION_ACCESS_KEY } from "../../auth/auth.constants";
import type { AuthenticatedUser } from "../../auth/types/authenticated-user.type";
import type { OrganizationAccessOptions } from "../decorators/organization-access.decorator";

type RequestWithOrganizationScope = {
  params?: Record<string, string | undefined>;
  user?: AuthenticatedUser;
};

@Injectable()
export class OrganizationAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const accessOptions = this.reflector.getAllAndOverride<OrganizationAccessOptions | undefined>(
      ORGANIZATION_ACCESS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!accessOptions) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithOrganizationScope>();
    const currentUser = request.user;

    if (!currentUser?.organizationId) {
      throw new ForbiddenException("Organization context is required");
    }

    if (!accessOptions.paramKey) {
      return true;
    }

    const organizationId = request.params?.[accessOptions.paramKey];

    if (!organizationId) {
      throw new ForbiddenException("Organization route parameter is required");
    }

    if (organizationId !== currentUser.organizationId) {
      throw new ForbiddenException("You cannot access another organization");
    }

    return true;
  }
}
