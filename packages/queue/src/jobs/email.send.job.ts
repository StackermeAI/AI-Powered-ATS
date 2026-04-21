import type { Job } from "bullmq";

import { deliverEmail } from "../email/email.transport";
import { renderEmailTemplate, type EmailJobData } from "../email/email.templates";
import { QUEUE_NAMES } from "../constants";
import type { RegisteredJobDefinition } from "../registry";

export const EMAIL_SEND_JOB_NAME = "email.send";
export const EMAIL_DIGEST_JOB_NAME = "email.daily-digest";
export type { EmailJobData } from "../email/email.templates";

export async function processEmailJob(job: Job<EmailJobData>) {
  await job.updateProgress(20);

  const renderedEmail = renderEmailTemplate(job.data);
  await job.updateProgress(60);

  const delivery = await deliverEmail({
    html: renderedEmail.html,
    subject: renderedEmail.subject,
    text: renderedEmail.text,
    to: job.data.to,
  });
  await job.updateProgress(100);

  return {
    deliveryMode: delivery.mode,
    messageId: delivery.messageId,
    subject: renderedEmail.subject,
    status: "delivered",
    to: job.data.to,
    processedAt: new Date().toISOString(),
    template: job.data.template,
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
