import type { LoggerService } from "@nestjs/common";
import { createStructuredLogger, getObservabilityConfig } from "@ai-powered-ats/observability";

export class NestStructuredLogger implements LoggerService {
  private readonly logger = createStructuredLogger({
    service: getObservabilityConfig().serviceName,
    runtime: "api",
  });

  debug(message: unknown, context?: string) {
    this.logger.debug(String(message), { context });
  }

  error(message: unknown, trace?: string, context?: string) {
    this.logger.error(String(message), { context, trace });
  }

  log(message: unknown, context?: string) {
    this.logger.info(String(message), { context });
  }

  verbose(message: unknown, context?: string) {
    this.logger.debug(String(message), { context });
  }

  warn(message: unknown, context?: string) {
    this.logger.warn(String(message), { context });
  }
}
