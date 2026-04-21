import type { Queue } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import { EMAIL_DIGEST_JOB_NAME, type EmailJobData } from "../jobs/email.send.job";
import { prepareBackgroundJobData } from "../jobs/job-metadata";

export async function registerCronJobs(emailQueue: Queue<EmailJobData>) {
  await emailQueue.add(
    EMAIL_DIGEST_JOB_NAME,
    prepareBackgroundJobData({
      to: process.env.DAILY_DIGEST_EMAIL ?? "ops@example.com",
      subject: "Daily recruiter digest",
      template: "daily-digest",
      payload: {
        generatedFor: "recruiting-ops",
      },
    }, {
      entityId: process.env.DAILY_DIGEST_EMAIL ?? "ops@example.com",
      entityType: "email",
      operation: "email.daily-digest",
      queueName: QUEUE_NAMES.emailDelivery,
      source: "scheduler",
      trigger: "daily-cron",
    }),
    {
      jobId: "daily-recruiter-digest",
      repeat: {
        pattern: "0 8 * * *",
      },
    },
  );
}
