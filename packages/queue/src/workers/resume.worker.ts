import { Worker } from "bullmq";

import { createWorkerOptions } from "../connection/redis";
import { processResumeParseJob } from "../jobs/resume.parse.job";
import { RESUME_QUEUE_NAME } from "../queues/resume.queue";

export function createResumeWorker() {
  return new Worker(RESUME_QUEUE_NAME, processResumeParseJob, createWorkerOptions());
}

if (require.main === module) {
  createResumeWorker();
}
