import { AiConfigurationError } from "../errors/openai.error";

export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
export const DEFAULT_OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";
export const DEFAULT_OPENAI_TIMEOUT_MS = 30_000;
export const DEFAULT_OPENAI_MAX_RETRIES = 2;

export type OpenAIConfig = {
  apiKey?: string;
  baseURL?: string;
  organization?: string;
  project?: string;
  defaultModel: string;
  defaultEmbeddingModel: string;
  timeoutMs: number;
  maxRetries: number;
};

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

export function getOpenAIConfig(): OpenAIConfig {
  return {
    apiKey: getOptionalEnv("OPENAI_API_KEY"),
    baseURL: getOptionalEnv("OPENAI_BASE_URL"),
    organization: getOptionalEnv("OPENAI_ORGANIZATION"),
    project: getOptionalEnv("OPENAI_PROJECT"),
    defaultModel: getOptionalEnv("OPENAI_MODEL") ?? DEFAULT_OPENAI_MODEL,
    defaultEmbeddingModel:
      getOptionalEnv("OPENAI_EMBEDDING_MODEL") ?? DEFAULT_OPENAI_EMBEDDING_MODEL,
    timeoutMs: getIntegerEnv("OPENAI_TIMEOUT_MS", DEFAULT_OPENAI_TIMEOUT_MS),
    maxRetries: getIntegerEnv("OPENAI_MAX_RETRIES", DEFAULT_OPENAI_MAX_RETRIES),
  };
}

export function isOpenAIConfigured(config: OpenAIConfig = getOpenAIConfig()) {
  return Boolean(config.apiKey);
}

export function assertOpenAIConfigured(
  config: OpenAIConfig = getOpenAIConfig(),
): asserts config is OpenAIConfig & { apiKey: string } {
  if (!config.apiKey) {
    throw new AiConfigurationError("OPENAI_API_KEY is not set.");
  }
}
