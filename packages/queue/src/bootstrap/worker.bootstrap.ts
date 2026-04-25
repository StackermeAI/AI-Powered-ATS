import type { Queue, Worker } from "bullmq";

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

  console.info(
    `[bullmq] worker bootstrap started with ${managedWorkers.length} workers and scheduled jobs registered`,
  );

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
    console.info(`[bullmq] received ${signal}, closing workers`);

    try {
      await bootstrap.close();
      console.info("[bullmq] workers closed");
      process.exit(0);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      console.error(`[bullmq] failed to close workers cleanly: ${message}`);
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
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error(`[bullmq] worker bootstrap failed: ${message}`);
    process.exit(1);
  });
}
