import type { Job } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import type { RegisteredJobDefinition } from "../registry";

export const EMAIL_SEND_JOB_NAME = "email.send";
export const EMAIL_DIGEST_JOB_NAME = "email.daily-digest";

export type EmailJobData = {
  to: string;
  subject: string;
  template: string;
  payload?: Record<string, unknown>;
};

export async function processEmailJob(job: Job<EmailJobData>) {
  return {
    to: job.data.to,
    subject: job.data.subject,
    processedAt: new Date().toISOString(),
    template: job.data.template,
    status: "queued-for-delivery",
  };
}

export const emailSendJob: RegisteredJobDefinition<EmailJobData> = {
  name: EMAIL_SEND_JOB_NAME,
  queueName: QUEUE_NAMES.emailDelivery,
  process: processEmailJob,
};

export const emailDigestJob: RegisteredJobDefinition<EmailJobData> = {
  name: EMAIL_DIGEST_JOB_NAME,
  queueName: QUEUE_NAMES.emailDelivery,
  process: processEmailJob,
};
