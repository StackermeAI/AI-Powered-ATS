import type { Queue } from "bullmq";

import { QUEUE_NAMES } from "../constants";
import { EMAIL_DIGEST_JOB_NAME, type EmailJobData } from "../jobs/email.send.job";
import { prepareBackgroundJobData } from "../jobs/job-metadata";
import type {
  AnalyticsRefreshJobData,
  CleanupJobData,
  ReminderDispatchJobData,
} from "../jobs/maintenance.jobs";
import {
  addAnalyticsRefreshJob,
  addCleanupJob,
  addReminderDispatchJob,
} from "../queues/maintenance.queue";

export async function registerCronJobs(
  emailQueue: Queue<EmailJobData>,
  maintenanceQueue: Queue<CleanupJobData | ReminderDispatchJobData | AnalyticsRefreshJobData>,
) {
  if (process.env.DAILY_DIGEST_EMAIL) {
    await emailQueue.add(
      EMAIL_DIGEST_JOB_NAME,
      prepareBackgroundJobData({
        to: process.env.DAILY_DIGEST_EMAIL,
        subject: "Daily recruiter digest",
        template: "daily-digest",
        payload: {
          generatedFor: "recruiting-ops",
        },
      }, {
        entityId: process.env.DAILY_DIGEST_EMAIL,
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

  await addCleanupJob(maintenanceQueue, prepareBackgroundJobData({
    pendingUploadMaxAgeHours: 24,
  }, {
    entityId: "system",
    entityType: "maintenance",
    operation: "maintenance.cleanup",
    queueName: QUEUE_NAMES.maintenance,
    source: "scheduler",
    trigger: "daily-cleanup-cron",
  }), {
    jobId: "maintenance-cleanup-daily",
    repeat: {
      pattern: "0 3 * * *",
    },
  });

  await addReminderDispatchJob(maintenanceQueue, prepareBackgroundJobData({
    reminderWindowHours: 24,
  }, {
    entityId: "system",
    entityType: "maintenance",
    operation: "maintenance.reminders",
    queueName: QUEUE_NAMES.maintenance,
    source: "scheduler",
    trigger: "hourly-reminder-cron",
  }), {
    jobId: "maintenance-reminders-hourly",
    repeat: {
      pattern: "0 * * * *",
    },
  });

  await addAnalyticsRefreshJob(maintenanceQueue, prepareBackgroundJobData({
    organizationId: null,
  }, {
    entityId: "all-organizations",
    entityType: "analytics",
    operation: "maintenance.analytics-refresh",
    queueName: QUEUE_NAMES.maintenance,
    source: "scheduler",
    trigger: "analytics-refresh-cron",
  }), {
    jobId: "maintenance-analytics-refresh",
    repeat: {
      pattern: "*/30 * * * *",
    },
  });
}
