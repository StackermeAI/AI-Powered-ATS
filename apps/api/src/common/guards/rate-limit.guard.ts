import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable } from "@nestjs/common";

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

type RateLimitRequest = {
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
    const windowMs = this.getWindowMs();
    const maxRequests = this.getMaxRequests();
    const key = this.buildKey(request);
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
