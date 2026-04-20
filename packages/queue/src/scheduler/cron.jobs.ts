import type { Queue } from "bullmq";

import { EMAIL_DIGEST_JOB_NAME, type EmailJobData } from "../jobs/email.send.job";

export async function registerCronJobs(emailQueue: Queue<EmailJobData>) {
  await emailQueue.add(
    EMAIL_DIGEST_JOB_NAME,
    {
      to: process.env.DAILY_DIGEST_EMAIL ?? "ops@example.com",
      subject: "Daily recruiter digest",
      template: "daily-digest",
      payload: {
        generatedFor: "recruiting-ops",
      },
    },
    {
      jobId: "daily-recruiter-digest",
      repeat: {
        pattern: "0 8 * * *",
      },
    },
  );
}
