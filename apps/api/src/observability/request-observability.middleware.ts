import { Injectable, NestMiddleware } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { createStructuredLogger, metrics } from "@ai-powered-ats/observability";

type RequestLike = {
  headers?: Record<string, string | string[] | undefined>;
  ip?: string;
  method?: string;
  originalUrl?: string;
  url?: string;
};

type ResponseLike = {
  on(event: "finish", listener: () => void): void;
  statusCode?: number;
};

function firstHeader(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

@Injectable()
export class RequestObservabilityMiddleware implements NestMiddleware {
  private readonly logger = createStructuredLogger({ component: "http", runtime: "api" });
  private activeRequests = 0;

  use(request: RequestLike, response: ResponseLike, next: () => void) {
    const startedAt = performance.now();
    const method = request.method ?? "UNKNOWN";
    const route = request.originalUrl ?? request.url ?? "unknown";
    const requestId =
      firstHeader(request.headers?.["x-request-id"]) ??
      firstHeader(request.headers?.["x-correlation-id"]) ??
      randomUUID();

    this.activeRequests += 1;
    metrics.gauge("http_requests_in_flight", "HTTP requests currently in flight", undefined, this.activeRequests);

    response.on("finish", () => {
      const durationSeconds = (performance.now() - startedAt) / 1000;
      const statusCode = response.statusCode ?? 0;
      const labels = {
        method,
        route,
        status_code: statusCode,
      };

      metrics.counter("http_requests_total", "Total HTTP requests", labels);
      metrics.histogram("http_request_duration_seconds", "HTTP request duration in seconds", labels, durationSeconds);
      this.activeRequests = Math.max(0, this.activeRequests - 1);
      metrics.gauge("http_requests_in_flight", "HTTP requests currently in flight", undefined, this.activeRequests);

      this.logger.info("HTTP request completed", {
        durationMs: Math.round(durationSeconds * 100000) / 100,
        ip: request.ip,
        method,
        requestId,
        route,
        statusCode,
      });
    });

    next();
  }
}
