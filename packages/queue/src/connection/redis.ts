import type { ConnectionOptions, QueueOptions, WorkerOptions } from "bullmq";
import Redis, { type RedisOptions } from "ioredis";

import { queueConfig, type RedisRetryConfig } from "../config";

function createRetryStrategy(retryConfig: RedisRetryConfig) {
  return (attemptsMade: number) => {
    if (retryConfig.maxAttempts === 0 || attemptsMade > retryConfig.maxAttempts) {
      return null;
    }

    return Math.min(attemptsMade * retryConfig.baseDelayMs, retryConfig.maxDelayMs);
  };
}

function parseRedisUrl(redisUrl: string): RedisOptions {
  const url = new URL(redisUrl);

  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    db: url.pathname && url.pathname !== "/" ? Number(url.pathname.slice(1)) : 0,
    tls: url.protocol === "rediss:" ? {} : undefined,
    connectTimeout: queueConfig.redis.connectTimeoutMs,
    maxRetriesPerRequest: null,
    retryStrategy: createRetryStrategy(queueConfig.redis.retry),
  };
}

export const redisUrl = queueConfig.redis.url;
export const redisOptions = parseRedisUrl(redisUrl);
export const bullConnection: ConnectionOptions = redisOptions;

export function createRedisClient(overrides: Partial<RedisOptions> = {}) {
  const client = new Redis({
    ...redisOptions,
    ...overrides,
    lazyConnect: true,
  });

  client.on("error", () => {});

  return client;
}

export function createQueueOptions(): QueueOptions {
  return {
    connection: bullConnection,
    defaultJobOptions: {
      attempts: 3,
      removeOnComplete: 1000,
      removeOnFail: 5000,
    },
  };
}

export function createDeadLetterQueueOptions(): QueueOptions {
  return {
    connection: bullConnection,
    defaultJobOptions: {
      attempts: 1,
      removeOnComplete: false,
      removeOnFail: false,
    },
  };
}

export function createWorkerOptions(): WorkerOptions {
  return {
    connection: bullConnection,
    concurrency: queueConfig.queueConcurrency,
  };
}
