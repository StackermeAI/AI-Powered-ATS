import "./config/load-root-env";

import { NestFactory } from "@nestjs/core";

import { validationSchema } from "./config/validation.schema";
import { AppModule } from "./app.module";

type SecurityHeadersResponse = {
  setHeader(name: string, value: string): void;
};

async function bootstrap() {
  const { error, value } = validationSchema.validate(process.env, {
    abortEarly: false,
    allowUnknown: true,
    stripUnknown: false,
  });

  if (error) {
    throw new Error(`Environment validation failed: ${error.message}`);
  }

  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.setGlobalPrefix("api");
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
