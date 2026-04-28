import "./config/load-root-env";

import { NestFactory } from "@nestjs/core";

import { validationSchema } from "./config/validation.schema";
import { AppModule } from "./app.module";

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
  app.enableCors({
    credentials: true,
    origin: process.env.WEB_ORIGIN?.trim() || true,
  });
  app.enableShutdownHooks();

  await app.listen(Number(value.PORT ?? process.env.PORT ?? 3001));
}

void bootstrap();
