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
