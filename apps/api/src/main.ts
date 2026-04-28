import "./config/load-root-env";
import { NestFactory } from "@nestjs/core";
import { getObservabilityConfig, registerProcessErrorTracking } from "@ai-powered-ats/observability";
import { validationSchema } from "./config/validation.schema";
import { ApiExceptionFilter } from "./observability/api-exception.filter";
import { AppModule } from "./app.module";
import { NestStructuredLogger } from "./observability/nest-structured-logger";

type SecurityHeadersResponse = {
  setHeader(name: string, value: string): void;
};

async function bootstrap() {
  const observability = getObservabilityConfig({ ...process.env, OBSERVABILITY_SERVICE_NAME: "ai-powered-ats-api" });
  process.env.OBSERVABILITY_SERVICE_NAME = observability.serviceName;
  registerProcessErrorTracking({ runtime: "api", service: observability.serviceName });

  const { error, value } = validationSchema.validate(process.env, {
    abortEarly: false,
    allowUnknown: true,
    stripUnknown: false,
  });

  if (error) {
    throw new Error(`Environment validation failed: ${error.message}`);
  }

  const app = await NestFactory.create(AppModule, {
    logger: new NestStructuredLogger(),
    rawBody: true,
  });

  app.setGlobalPrefix("api");
  app.useGlobalFilters(new ApiExceptionFilter());
  app.use((
    _request: unknown,
    response: SecurityHeadersResponse,
    next: () => void,
  ) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

    if ((process.env.NODE_ENV ?? "development") === "production") {
      response.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }

    next();
  });
  app.enableCors({
    credentials: true,
    origin: process.env.WEB_ORIGIN?.trim() || true,
  });
  app.enableShutdownHooks();

  await app.listen(Number(value.PORT ?? process.env.PORT ?? 3001));
}

void bootstrap();
