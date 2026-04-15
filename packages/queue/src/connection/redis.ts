import type { ConnectionOptions, QueueOptions, WorkerOptions } from "bullmq";
import Redis, { type RedisOptions } from "ioredis";

const DEFAULT_REDIS_URL = "redis://127.0.0.1:6379";

function parseRedisUrl(redisUrl: string): RedisOptions {
  const url = new URL(redisUrl);

  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username || undefined,
    password: url.password || undefined,
    db: url.pathname && url.pathname !== "/" ? Number(url.pathname.slice(1)) : 0,
    tls: url.protocol === "rediss:" ? {} : undefined,
    maxRetriesPerRequest: null,
  };
}

export const redisUrl = process.env.REDIS_URL ?? DEFAULT_REDIS_URL;
export const redisOptions = parseRedisUrl(redisUrl);
export const bullConnection: ConnectionOptions = redisOptions;

export function createRedisClient() {
  return new Redis(redisOptions);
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

export function createWorkerOptions(): WorkerOptions {
  return {
    connection: bullConnection,
    concurrency: Number(process.env.QUEUE_CONCURRENCY ?? 5),
  };
}
