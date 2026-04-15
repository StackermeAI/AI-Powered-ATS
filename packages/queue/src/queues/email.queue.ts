import { Queue, type JobsOptions } from "bullmq";

import { createQueueOptions } from "../connection/redis";

export const EMAIL_QUEUE_NAME = "email-delivery";
export const EMAIL_SEND_JOB_NAME = "email.send";
export const EMAIL_DIGEST_JOB_NAME = "email.daily-digest";

export type EmailJobData = {
  to: string;
  subject: string;
  template: string;
  payload?: Record<string, unknown>;
};

export function createEmailQueue() {
  return new Queue<EmailJobData>(EMAIL_QUEUE_NAME, createQueueOptions());
}

export function addEmailJob(queue: Queue<EmailJobData>, data: EmailJobData, options?: JobsOptions) {
  return queue.add(EMAIL_SEND_JOB_NAME, data, options);
}
