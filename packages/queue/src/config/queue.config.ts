export const DEFAULT_REDIS_URL = "redis://127.0.0.1:6379";
export const DEFAULT_QUEUE_CONCURRENCY = 5;
export const DEFAULT_REDIS_CONNECT_TIMEOUT_MS = 10_000;
export const DEFAULT_REDIS_RETRY_BASE_DELAY_MS = 250;
export const DEFAULT_REDIS_RETRY_MAX_DELAY_MS = 5_000;
export const DEFAULT_REDIS_RETRY_MAX_ATTEMPTS = 20;

export type RedisRetryConfig = {
  baseDelayMs: number;
  maxAttempts: number;
  maxDelayMs: number;
};

export type QueueConfig = {
  queueConcurrency: number;
  redis: {
    connectTimeoutMs: number;
    retry: RedisRetryConfig;
    url: string;
  };
};

function getStringEnv(name: string, fallback: string) {
  const value = process.env[name]?.trim();

  return value ? value : fallback;
}

function getPositiveIntegerEnv(name: string, fallback: number) {
  const rawValue = process.env[name]?.trim();

  if (!rawValue) {
    return fallback;
  }

  const parsedValue = Number.parseInt(rawValue, 10);

  return Number.isInteger(parsedValue) && parsedValue > 0 ? parsedValue : fallback;
}

function getNonNegativeIntegerEnv(name: string, fallback: number) {
  const rawValue = process.env[name]?.trim();

  if (!rawValue) {
    return fallback;
  }

  const parsedValue = Number.parseInt(rawValue, 10);

  return Number.isInteger(parsedValue) && parsedValue >= 0 ? parsedValue : fallback;
}

export function loadQueueConfig(): QueueConfig {
  return {
    queueConcurrency: getPositiveIntegerEnv("QUEUE_CONCURRENCY", DEFAULT_QUEUE_CONCURRENCY),
    redis: {
      url: getStringEnv("REDIS_URL", DEFAULT_REDIS_URL),
      connectTimeoutMs: getPositiveIntegerEnv(
        "REDIS_CONNECT_TIMEOUT_MS",
        DEFAULT_REDIS_CONNECT_TIMEOUT_MS,
      ),
      retry: {
        baseDelayMs: getPositiveIntegerEnv(
          "REDIS_RETRY_BASE_DELAY_MS",
          DEFAULT_REDIS_RETRY_BASE_DELAY_MS,
        ),
        maxDelayMs: getPositiveIntegerEnv(
          "REDIS_RETRY_MAX_DELAY_MS",
          DEFAULT_REDIS_RETRY_MAX_DELAY_MS,
        ),
        maxAttempts: getNonNegativeIntegerEnv(
          "REDIS_RETRY_MAX_ATTEMPTS",
          DEFAULT_REDIS_RETRY_MAX_ATTEMPTS,
        ),
      },
    },
  };
}

export const queueConfig = loadQueueConfig();
