import type { Queue, Worker } from "bullmq";

import { createEmailQueue } from "../queues";
import { registerCronJobs } from "../scheduler";
import {
  createEmailWorker,
  createEmbeddingWorker,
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

function attachWorkerLogging(entry: ManagedWorker) {
  entry.worker.on("ready", () => {
    console.info(`[bullmq] ${entry.name} worker ready`);
  });

  entry.worker.on("failed", (job, error) => {
    console.error(
      `[bullmq] ${entry.name} worker failed job ${job?.name ?? "unknown"} (${job?.id ?? "n/a"}): ${error.message}`,
    );
  });

  entry.worker.on("error", (error) => {
    console.error(`[bullmq] ${entry.name} worker error: ${error.message}`);
  });
}

async function closeAll(resources: Array<{ close: () => Promise<unknown> }>) {
  await Promise.allSettled(resources.map((resource) => resource.close()));
}

export async function startWorkerBootstrap(): Promise<WorkerBootstrap> {
  const emailQueue = createEmailQueue();

  await registerCronJobs(emailQueue);

  const managedWorkers: ManagedWorker[] = [
    { name: "resume", worker: createResumeWorker() },
    { name: "scoring", worker: createScoringWorker() },
    { name: "embedding", worker: createEmbeddingWorker() },
    { name: "email", worker: createEmailWorker() },
  ];

  for (const entry of managedWorkers) {
    attachWorkerLogging(entry);
  }

  console.info(
    `[bullmq] worker bootstrap started with ${managedWorkers.length} workers and scheduled jobs registered`,
  );

  return {
    queues: [emailQueue],
    workers: managedWorkers.map((entry) => entry.worker),
    close: async () => {
      await closeAll([
        ...managedWorkers.map((entry) => entry.worker),
        emailQueue,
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
