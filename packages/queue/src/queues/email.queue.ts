import { Queue, type JobsOptions } from "bullmq";

import { mergeRetryPolicy, retryPolicies } from "../config/retry-policy";
import { createQueueOptions } from "../connection/redis";
import { QUEUE_NAMES } from "../constants";
import {
  EMAIL_DIGEST_JOB_NAME,
  EMAIL_SEND_JOB_NAME,
  type EmailJobData,
} from "../jobs/email.send.job";

export const EMAIL_QUEUE_NAME = QUEUE_NAMES.emailDelivery;

export function createEmailQueue() {
  return new Queue<EmailJobData>(EMAIL_QUEUE_NAME, createQueueOptions());
}

export function addEmailJob(queue: Queue<EmailJobData>, data: EmailJobData, options?: JobsOptions) {
  return queue.add(EMAIL_SEND_JOB_NAME, data, mergeRetryPolicy(retryPolicies.emailDelivery, options));
}
