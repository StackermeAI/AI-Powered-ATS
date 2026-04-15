import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { DEFAULT_JWT_SECRET, IS_PUBLIC_KEY } from "../../auth/auth.constants";
import type { AuthenticatedUser } from "../../auth/types/authenticated-user.type";
import { verifyJwt } from "../../auth/utils/jwt.util";

type RequestWithAuth = {
  headers: {
    authorization?: string;
  };
  user?: AuthenticatedUser;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const authorizationHeader = request.headers.authorization;

    if (!authorizationHeader) {
      throw new UnauthorizedException("Authentication token is required");
    }

    const [scheme, token] = authorizationHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      throw new UnauthorizedException("Authorization header must use Bearer token");
    }

    try {
      const payload = verifyJwt(token, process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET);

      request.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
        organizationId: payload.organizationId,
        name: payload.name,
      };

      return true;
    } catch {
      throw new UnauthorizedException("Invalid or expired authentication token");
    }
  }
}
