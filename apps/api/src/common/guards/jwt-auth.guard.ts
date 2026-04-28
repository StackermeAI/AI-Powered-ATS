import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { DEFAULT_JWT_SECRET, IS_PUBLIC_KEY } from "../../auth/auth.constants";
import { getAuthCookie } from "../../auth/auth-cookie.util";
import type { AuthenticatedUser } from "../../auth/types/authenticated-user.type";
import { verifyJwt } from "../../auth/utils/jwt.util";
import { PrismaService } from "../../prisma/prisma.service";

type RequestWithAuth = {
  headers: {
    authorization?: string;
    cookie?: string;
  };
  user?: AuthenticatedUser;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) { }

  async canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithAuth>();
    const authorizationHeader = request.headers.authorization;
    const cookieToken = getAuthCookie(request.headers);

    if (!cookieToken && !authorizationHeader) {
      throw new UnauthorizedException("Authentication token is required");
    }

    const token = cookieToken ?? this.getBearerToken(authorizationHeader);

    if (!token) {
      throw new UnauthorizedException("Authentication token is required");
    }

    try {
      const payload = verifyJwt(token, process.env.JWT_SECRET ?? DEFAULT_JWT_SECRET);
      const activeSessions = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "AuthSession"
        WHERE "id" = ${payload.sessionId}
          AND "userId" = ${payload.sub}
          AND "revokedAt" IS NULL
          AND "expiresAt" > ${new Date()}
        LIMIT 1
      `;

      if (activeSessions.length === 0) {
        throw new UnauthorizedException("Session is no longer active");
      }

      request.user = {
        id: payload.sub,
        sessionId: payload.sessionId,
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

  private getBearerToken(authorizationHeader?: string) {
    if (!authorizationHeader) {
      return null;
    }

    const [scheme, token] = authorizationHeader.split(" ");

    return scheme === "Bearer" && token ? token : null;
  }
}
