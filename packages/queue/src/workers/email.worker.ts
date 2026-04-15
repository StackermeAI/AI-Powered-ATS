import { Worker, type Job } from "bullmq";

import { createWorkerOptions } from "../connection/redis";
import { EMAIL_DIGEST_JOB_NAME, EMAIL_QUEUE_NAME, EMAIL_SEND_JOB_NAME, type EmailJobData } from "../queues/email.queue";

async function processEmailJob(job: Job<EmailJobData>) {
  if (job.name !== EMAIL_SEND_JOB_NAME && job.name !== EMAIL_DIGEST_JOB_NAME) {
    throw new Error(`Unsupported email job: ${job.name}`);
  }

  return {
    to: job.data.to,
    subject: job.data.subject,
    processedAt: new Date().toISOString(),
    template: job.data.template,
    status: "queued-for-delivery",
  };
}

export function createEmailWorker() {
  return new Worker(EMAIL_QUEUE_NAME, processEmailJob, createWorkerOptions());
}

if (require.main === module) {
  createEmailWorker();
}
