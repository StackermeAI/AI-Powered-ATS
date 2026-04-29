import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "../../auth/auth.constants";
import { getAuthCookie, getCsrfCookie } from "../../auth/auth-cookie.util";

type CsrfRequest = {
  headers: {
    cookie?: string;
    "x-csrf-token"?: string;
  };
  method?: string;
  path?: string;
};

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const PUBLIC_AUTH_EXEMPT_PATHS = new Set([
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/password-reset/request",
  "/api/auth/password-reset/confirm",
  "/api/auth/email/verify",
]);

@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<CsrfRequest>();
    const method = request.method?.toUpperCase() ?? "GET";

    if (!MUTATING_METHODS.has(method)) {
      return true;
    }

    if (this.isPublicAuthExemptPath(request.path)) {
      return true;
    }

    const authCookie = getAuthCookie(request.headers);

    if (!authCookie) {
      return true;
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic && request.path !== "/api/auth/logout") {
      return true;
    }

    const csrfCookie = getCsrfCookie(request.headers);
    const csrfHeader = request.headers["x-csrf-token"];

    if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
      throw new ForbiddenException("CSRF token is missing or invalid");
    }

    return true;
  }

  private isPublicAuthExemptPath(path?: string) {
    return path ? PUBLIC_AUTH_EXEMPT_PATHS.has(path) : false;
  }
}
