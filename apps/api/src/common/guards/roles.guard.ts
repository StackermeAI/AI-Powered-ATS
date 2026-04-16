import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { UserRole } from "@ai-powered-ats/db";

import { IS_PUBLIC_KEY, ROLES_KEY } from "../../auth/auth.constants";
import type { AuthenticatedUser } from "../../auth/types/authenticated-user.type";

type RequestWithAuth = {
  user?: AuthenticatedUser;
};

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const currentUser = request.user;

    if (!currentUser) {
      throw new ForbiddenException("Authenticated user context is missing");
    }

    if (!requiredRoles.includes(currentUser.role)) {
      throw new ForbiddenException("You do not have permission to access this resource");
    }

    return true;
  }
}
