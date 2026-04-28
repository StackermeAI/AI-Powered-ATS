import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { bullConnection, createRedisClient, QUEUE_NAMES, type QueueName } from "@ai-powered-ats/queue";
import { Prisma } from "@ai-powered-ats/db";
import { getObservabilityConfig, metrics } from "@ai-powered-ats/observability";
import { Queue } from "bullmq";
import { PrismaService } from "../prisma/prisma.service";

type HealthStatus = "ok" | "degraded" | "error";

type BasicCheck = {
  status: HealthStatus;
  latencyMs?: number;
  error?: string;
};

type QueueHealth = {
  name: QueueName;
  status: HealthStatus;
  counts: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    paused: number;
    prioritized: number;
  };
};

type WorkerHealth = {
  status: HealthStatus;
  configuredWorkers: string[];
  queues: QueueHealth[];
  summary: {
    failedJobs: number;
    pendingJobs: number;
    deadLetterBacklog: number;
  };
  error?: string;
};

type HealthResponse = {
  status: HealthStatus;
  service: "api";
  timestamp: string;
  uptimeSeconds: number;
  uptimeChecks: {
    live: string;
    metrics: string;
    ready: string;
    externalTargets: string[];
  };
  checks: {
    api: BasicCheck;
    database: BasicCheck;
    redis: BasicCheck;
    workers: WorkerHealth;
  };
};

const HEALTH_QUEUE_NAMES: QueueName[] = [
  QUEUE_NAMES.resumeProcessing,
  QUEUE_NAMES.aiTasks,
  QUEUE_NAMES.aiEmbeddings,
  QUEUE_NAMES.emailDelivery,
  QUEUE_NAMES.maintenance,
  QUEUE_NAMES.deadLetter,
];

const CONFIGURED_WORKERS = ["resume", "scoring", "embedding", "email", "maintenance"] as const;

@Injectable()
export class HealthService implements OnModuleDestroy {
  private redis?: ReturnType<typeof createRedisClient>;
  private queues?: Map<QueueName, Queue>;

  constructor(private readonly prisma: PrismaService) { }

  async getHealth(): Promise<HealthResponse> {
    const [database, redis, workers] = await Promise.all([
      this.getDatabaseHealth(),
      this.getRedisHealth(),
      this.getWorkerHealth(),
    ]);

    return {
      status: this.mergeStatuses([database.status, redis.status, workers.status]),
      service: "api",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.round(process.uptime()),
      uptimeChecks: {
        live: "/api/health/live",
        metrics: "/api/health/metrics",
        ready: "/api/health/ready",
        externalTargets: getObservabilityConfig().uptimeCheckUrls,
      },
      checks: {
        api: {
          status: "ok",
          latencyMs: 0,
        },
        database,
        redis,
        workers,
      },
    };
  }

  async onModuleDestroy() {
    await Promise.allSettled([
      this.redis?.quit(),
      ...[...(this.queues?.values() ?? [])].map((queue) => queue.close()),
    ]);
  }

  private async getDatabaseHealth(): Promise<BasicCheck> {
    const startedAt = performance.now();

    try {
      await this.prisma.$queryRaw(Prisma.sql`SELECT 1`);

      return {
        status: "ok",
        latencyMs: this.toLatency(startedAt),
      };
    } catch (error) {
      return {
        status: "error",
        latencyMs: this.toLatency(startedAt),
        error: this.normalizeErrorMessage(error),
      };
    }
  }

  private async getRedisHealth(): Promise<BasicCheck> {
    const startedAt = performance.now();

    try {
      const result = await this.getRedis().ping();

      return {
        status: result === "PONG" ? "ok" : "degraded",
        latencyMs: this.toLatency(startedAt),
        ...(result === "PONG" ? {} : { error: `Unexpected ping response: ${result}` }),
      };
    } catch (error) {
      return {
        status: "error",
        latencyMs: this.toLatency(startedAt),
        error: this.normalizeErrorMessage(error),
      };
    }
  }

  private async getWorkerHealth(): Promise<WorkerHealth> {
    try {
      const queues = await Promise.all(
        [...this.getQueues().entries()].map(async ([name, queue]) => {
          const counts = await queue.getJobCounts(
            "waiting",
            "active",
            "completed",
            "failed",
            "delayed",
            "paused",
            "prioritized",
          );

          return {
            name,
            status: counts.failed > 0 ? "degraded" : "ok",
            counts: {
              waiting: counts.waiting ?? 0,
              active: counts.active ?? 0,
              completed: counts.completed ?? 0,
              failed: counts.failed ?? 0,
              delayed: counts.delayed ?? 0,
              paused: counts.paused ?? 0,
              prioritized: counts.prioritized ?? 0,
            },
          } satisfies QueueHealth;
        }),
      );

      for (const queue of queues) {
        metrics.gauge("queue_jobs_waiting", "Queue jobs waiting", { queue: queue.name }, queue.counts.waiting);
        metrics.gauge("queue_jobs_active", "Queue jobs active", { queue: queue.name }, queue.counts.active);
        metrics.gauge("queue_jobs_failed", "Queue jobs failed", { queue: queue.name }, queue.counts.failed);
        metrics.gauge("queue_jobs_delayed", "Queue jobs delayed", { queue: queue.name }, queue.counts.delayed);
      }

      const summary = queues.reduce(
        (accumulator, queue) => {
          accumulator.failedJobs += queue.counts.failed;
          accumulator.pendingJobs +=
            queue.counts.waiting + queue.counts.active + queue.counts.delayed + queue.counts.prioritized;

          if (queue.name === QUEUE_NAMES.deadLetter) {
            accumulator.deadLetterBacklog =
              queue.counts.waiting + queue.counts.delayed + queue.counts.prioritized;
          }

          return accumulator;
        },
        {
          failedJobs: 0,
          pendingJobs: 0,
          deadLetterBacklog: 0,
        },
      );

      return {
        status:
          summary.deadLetterBacklog > 0 || summary.failedJobs > 0
            ? "degraded"
            : "ok",
        configuredWorkers: [...CONFIGURED_WORKERS],
        queues,
        summary,
      };
    } catch (error) {
      return {
        status: "error",
        configuredWorkers: [...CONFIGURED_WORKERS],
        queues: [],
        summary: {
          failedJobs: 0,
          pendingJobs: 0,
          deadLetterBacklog: 0,
        },
        error: this.normalizeErrorMessage(error),
      };
    }
  }

  private mergeStatuses(statuses: HealthStatus[]): HealthStatus {
    if (statuses.includes("error")) {
      return "error";
    }

    if (statuses.includes("degraded")) {
      return "degraded";
    }

    return "ok";
  }

  private normalizeErrorMessage(error: unknown) {
    return error instanceof Error ? error.message : "Unknown error";
  }

  private toLatency(startedAt: number) {
    return Math.round((performance.now() - startedAt) * 100) / 100;
  }

  private getRedis() {
    this.redis ??= createRedisClient();
    return this.redis;
  }

  private getQueues() {
    this.queues ??= new Map(
      HEALTH_QUEUE_NAMES.map((name) => [
        name,
        new Queue(name, {
          connection: bullConnection,
        }),
      ]),
    );

    return this.queues;
  }
}
