import type { Job } from "bullmq";

import { EmailDeliveryService, type EmailJobData } from "../email";
import { QUEUE_NAMES } from "../constants";
import type { RegisteredJobDefinition } from "../registry";

export const EMAIL_SEND_JOB_NAME = "email.send";
export const EMAIL_DIGEST_JOB_NAME = "email.daily-digest";
export type { EmailJobData } from "../email/email.templates";

const emailDeliveryService = new EmailDeliveryService();

export async function processEmailJob(job: Job<EmailJobData>) {
  await job.updateProgress(20);
  const delivery = await emailDeliveryService.sendTemplate(job.data);
  await job.updateProgress(100);

  return {
    deliveryMode: delivery.deliveryMode,
    messageId: delivery.messageId,
    subject: delivery.subject,
    status: "delivered",
    to: job.data.to,
    processedAt: new Date().toISOString(),
    template: delivery.template,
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
