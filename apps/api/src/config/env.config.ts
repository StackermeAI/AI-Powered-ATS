function getOptionalEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();

  return value ? value : undefined;
}

function getIntegerEnv(name: string, fallback: number) {
  const rawValue = process.env[name]?.trim();

  if (!rawValue) {
    return fallback;
  }

  const parsedValue = Number.parseInt(rawValue, 10);

  return Number.isInteger(parsedValue) && parsedValue >= 0 ? parsedValue : fallback;
}

export default () => ({
  port: Number(process.env.PORT ?? 3001),
  nodeEnv: process.env.NODE_ENV ?? "development",
  redis: {
    url: getOptionalEnv("REDIS_URL") ?? "redis://127.0.0.1:6379",
    connectTimeoutMs: getIntegerEnv("REDIS_CONNECT_TIMEOUT_MS", 10_000),
    retryBaseDelayMs: getIntegerEnv("REDIS_RETRY_BASE_DELAY_MS", 250),
    retryMaxDelayMs: getIntegerEnv("REDIS_RETRY_MAX_DELAY_MS", 5_000),
    retryMaxAttempts: getIntegerEnv("REDIS_RETRY_MAX_ATTEMPTS", 20),
  },
  queue: {
    concurrency: getIntegerEnv("QUEUE_CONCURRENCY", 5),
  },
  openai: {
    apiKey: getOptionalEnv("OPENAI_API_KEY"),
    baseURL: getOptionalEnv("OPENAI_BASE_URL"),
    organization: getOptionalEnv("OPENAI_ORGANIZATION"),
    project: getOptionalEnv("OPENAI_PROJECT"),
    model: getOptionalEnv("OPENAI_MODEL") ?? "gpt-4o-mini",
    embeddingModel: getOptionalEnv("OPENAI_EMBEDDING_MODEL") ?? "text-embedding-3-small",
    timeoutMs: getIntegerEnv("OPENAI_TIMEOUT_MS", 30_000),
    maxRetries: getIntegerEnv("OPENAI_MAX_RETRIES", 2),
  },
});
