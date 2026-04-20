import { Worker, type Job, type WorkerOptions } from "bullmq";

import { createWorkerOptions } from "../connection";
import type { QueueName } from "../constants";
import { getRegisteredJob, getRegisteredJobs } from "../registry";

function getSupportedJobNames(queueName: QueueName) {
  return getRegisteredJobs(queueName)
    .map((definition) => definition.name)
    .join(", ");
}

export function createRegisteredWorker(queueName: QueueName, workerOptions?: WorkerOptions) {
  return new Worker(
    queueName,
    async (job: Job) => {
      const registeredJob = getRegisteredJob(queueName, job.name);

      if (!registeredJob) {
        const supportedJobNames = getSupportedJobNames(queueName) || "none";

        throw new Error(
          `Unsupported job "${job.name}" for queue "${queueName}". Registered jobs: ${supportedJobNames}.`,
        );
      }

      return registeredJob.process(job);
    },
    {
      ...createWorkerOptions(),
      ...workerOptions,
    },
  );
}
