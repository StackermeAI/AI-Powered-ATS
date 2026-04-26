import "./config/load-root-env";

import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";

import { validationSchema } from "./config/validation.schema";
import { AppModule } from "./app.module";

type HeaderResponse = {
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

  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.set("etag", false);
  app.setGlobalPrefix("api");
  app.enableCors();
  app.enableShutdownHooks();
  app.use((_request: unknown, response: HeaderResponse, next: () => void) => {
    response.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    response.setHeader("Pragma", "no-cache");
    response.setHeader("Expires", "0");
    next();
  });

  await app.listen(Number(value.PORT ?? process.env.PORT ?? 3001));
}

void bootstrap();
