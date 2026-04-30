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

type CorsOriginCallback = (error: Error | null, allow?: boolean) => void;

function getAllowedCorsOrigins() {
  const configuredOrigins = [
    process.env.WEB_ORIGIN,
    process.env.WEB_URL,
    process.env.APP_BASE_URL,
  ]
    .flatMap((value) => value?.split(",") ?? [])
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => {
      try {
        const url = new URL(value);

        return url.origin;
      } catch {
        return value;
      }
    });

  if ((process.env.NODE_ENV ?? "development") !== "production") {
    configuredOrigins.push(
      "http://localhost:3000",
      "http://127.0.0.1:3000",
      "http://[::1]:3000",
    );
  }

  return Array.from(new Set(configuredOrigins));
}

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
  const allowedCorsOrigins = getAllowedCorsOrigins();

  app.enableCors({
    allowedHeaders: ["Authorization", "Content-Type", "X-CSRF-Token"],
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    optionsSuccessStatus: 204,
    origin(origin: string | undefined, callback: CorsOriginCallback) {
      if (!origin || allowedCorsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`CORS origin is not allowed: ${origin}`));
    },
  });
  app.enableShutdownHooks();

  await app.listen(Number(value.PORT ?? process.env.PORT ?? 3001));
}

void bootstrap();
