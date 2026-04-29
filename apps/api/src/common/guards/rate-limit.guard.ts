import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from "@nestjs/common";

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type RateLimitRequest = {
  body?: {
    email?: unknown;
  };
  ip?: string;
  method?: string;
  path?: string;
  route?: {
    path?: string;
  };
  socket?: {
    remoteAddress?: string;
  };
};

const buckets = new Map<string, RateLimitBucket>();

@Injectable()
export class RateLimitGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<RateLimitRequest>();
    const now = Date.now();
    const rule = this.resolveRule(request);
    const windowMs = rule.windowMs;
    const maxRequests = rule.maxRequests;
    const key = rule.key;
    const bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      buckets.set(key, {
        count: 1,
        resetAt: now + windowMs,
      });
      this.pruneExpiredBuckets(now);
      return true;
    }

    bucket.count += 1;

    if (bucket.count > maxRequests) {
      throw new HttpException(
        "Too many requests. Please slow down and try again.",
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private buildKey(request: RateLimitRequest) {
    const ip = request.ip ?? request.socket?.remoteAddress ?? "unknown";
    const route = request.route?.path ?? request.path ?? "unknown";

    return `${ip}:${request.method ?? "GET"}:${route}`;
  }

  private resolveRule(request: RateLimitRequest) {
    const ip = request.ip ?? request.socket?.remoteAddress ?? "unknown";
    const route = request.route?.path ?? request.path ?? "unknown";
    const email = this.normalizeEmail(request.body?.email);

    if (this.matchesRoute(route, "/auth/login", "/api/auth/login") && request.method === "POST") {
      return {
        key: `${ip}:auth-login:${email ?? "unknown"}`,
        maxRequests: this.getPositiveInteger(process.env.AUTH_LOGIN_RATE_LIMIT_MAX, 5),
        windowMs: this.getPositiveInteger(process.env.AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS, 600) * 1000,
      };
    }

    if (
      this.matchesRoute(route, "/auth/password-reset/request", "/api/auth/password-reset/request") &&
      request.method === "POST"
    ) {
      return {
        key: `${ip}:auth-reset:${email ?? "unknown"}`,
        maxRequests: this.getPositiveInteger(process.env.AUTH_RESET_RATE_LIMIT_MAX, 3),
        windowMs: this.getPositiveInteger(process.env.AUTH_RESET_RATE_LIMIT_WINDOW_SECONDS, 3600) * 1000,
      };
    }

    if (this.matchesRoute(route, "/auth/register", "/api/auth/register") && request.method === "POST") {
      return {
        key: `${ip}:auth-register`,
        maxRequests: this.getPositiveInteger(process.env.AUTH_REGISTER_RATE_LIMIT_MAX, 10),
        windowMs: this.getPositiveInteger(process.env.AUTH_REGISTER_RATE_LIMIT_WINDOW_SECONDS, 3600) * 1000,
      };
    }

    if (this.matchesRoute(route, "/organizations", "/api/organizations") && request.method === "POST") {
      return {
        key: `${ip}:organization-create`,
        maxRequests: this.getPositiveInteger(process.env.ORGANIZATION_CREATE_RATE_LIMIT_MAX, 5),
        windowMs: this.getPositiveInteger(process.env.ORGANIZATION_CREATE_RATE_LIMIT_WINDOW_SECONDS, 3600) * 1000,
      };
    }

    return {
      key: this.buildKey(request),
      maxRequests: this.getMaxRequests(),
      windowMs: this.getWindowMs(),
    };
  }

  private normalizeEmail(value: unknown) {
    return typeof value === "string" ? value.trim().toLowerCase() : null;
  }

  private matchesRoute(route: string, ...candidates: string[]) {
    return candidates.includes(route);
  }

  private getPositiveInteger(value: string | undefined, fallback: number) {
    const parsed = Number(value);

    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }

  private getWindowMs() {
    const seconds = Number(process.env.RATE_LIMIT_WINDOW_SECONDS ?? 60);

    return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 60_000;
  }

  private getMaxRequests() {
    const maxRequests = Number(process.env.RATE_LIMIT_MAX_REQUESTS ?? 120);

    return Number.isInteger(maxRequests) && maxRequests > 0 ? maxRequests : 120;
  }

  private pruneExpiredBuckets(now: number) {
    if (buckets.size < 1000) {
      return;
    }

    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }
}
