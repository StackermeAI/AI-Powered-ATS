import type { Queue, Worker } from "bullmq";
import {
  captureException,
  createStructuredLogger,
  getObservabilityConfig,
  registerProcessErrorTracking,
} from "@ai-powered-ats/observability";

import { attachWorkerLifecycleTracking, closeJobEventTrackerResources } from "./job-event-tracker";
import { createRedisClient, redisUrl } from "../connection";
import { createEmailQueue, createMaintenanceQueue } from "../queues";
import { registerCronJobs } from "../scheduler";
import {
  createEmailWorker,
  createEmbeddingWorker,
  createMaintenanceWorker,
  createResumeWorker,
  createScoringWorker,
} from "../workers";

type ManagedWorker = {
  name: string;
  worker: Worker;
};

const observability = getObservabilityConfig({
  ...process.env,
  OBSERVABILITY_SERVICE_NAME: process.env.OBSERVABILITY_SERVICE_NAME || "ai-powered-ats-worker",
});
process.env.OBSERVABILITY_SERVICE_NAME = observability.serviceName;
registerProcessErrorTracking({ runtime: "worker", service: observability.serviceName });

const logger = createStructuredLogger({
  runtime: "worker",
  service: observability.serviceName,
});

export type WorkerBootstrap = {
  close: () => Promise<void>;
  queues: Queue[];
  workers: Worker[];
};

async function closeAll(resources: Array<{ close: () => Promise<unknown> }>) {
  await Promise.allSettled(resources.map((resource) => resource.close()));
}

async function ensureRedisIsReachable() {
  const client = createRedisClient({
    enableOfflineQueue: false,
    retryStrategy: () => null,
  });

  try {
    await client.connect();
    await client.ping();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    throw new Error(
      `Redis is not reachable at ${redisUrl}. Start Redis or update REDIS_URL before running the worker. Original error: ${message}`,
    );
  } finally {
    client.disconnect();
  }
}

export async function startWorkerBootstrap(): Promise<WorkerBootstrap> {
  await ensureRedisIsReachable();

  const emailQueue = createEmailQueue();
  const maintenanceQueue = createMaintenanceQueue();

  await registerCronJobs(emailQueue, maintenanceQueue);

  const managedWorkers: ManagedWorker[] = [
    { name: "resume", worker: createResumeWorker() },
    { name: "scoring", worker: createScoringWorker() },
    { name: "embedding", worker: createEmbeddingWorker() },
    { name: "email", worker: createEmailWorker() },
    { name: "maintenance", worker: createMaintenanceWorker() },
  ];

  for (const entry of managedWorkers) {
    attachWorkerLifecycleTracking(entry);
  }

  logger.info("Worker bootstrap started", {
    scheduledJobsRegistered: true,
    workerCount: managedWorkers.length,
  });

  return {
    queues: [emailQueue, maintenanceQueue],
    workers: managedWorkers.map((entry) => entry.worker),
    close: async () => {
      await closeAll([
        ...managedWorkers.map((entry) => entry.worker),
        emailQueue,
        maintenanceQueue,
        { close: closeJobEventTrackerResources },
      ]);
    },
  };
}

export async function runWorkerBootstrap() {
  const bootstrap = await startWorkerBootstrap();
  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    logger.info("Received shutdown signal, closing workers", { signal });

    try {
      await bootstrap.close();
      logger.info("Workers closed");
      process.exit(0);
    } catch (error) {
      logger.error("Failed to close workers cleanly", undefined, error);
      void captureException(error, {
        runtime: "worker",
        signal,
      });
      process.exit(1);
    }
  };

  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });

  await new Promise<void>(() => undefined);
}

if (require.main === module) {
  void runWorkerBootstrap().catch((error: unknown) => {
    logger.error("Worker bootstrap failed", undefined, error);
    void captureException(error, { runtime: "worker" });
    process.exit(1);
  });
}
