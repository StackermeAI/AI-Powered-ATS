import { Queue, type JobsOptions } from "bullmq";

import { mergeRetryPolicy, retryPolicies } from "../config/retry-policy";
import { createQueueOptions } from "../connection/redis";
import { QUEUE_NAMES } from "../constants";
import {
  ANALYTICS_REFRESH_JOB_NAME,
  CLEANUP_RUN_JOB_NAME,
  REMINDER_DISPATCH_JOB_NAME,
  type AnalyticsRefreshJobData,
  type CleanupJobData,
  type ReminderDispatchJobData,
} from "../jobs/maintenance.jobs";

export const MAINTENANCE_QUEUE_NAME = QUEUE_NAMES.maintenance;

export function createMaintenanceQueue() {
  return new Queue<CleanupJobData | ReminderDispatchJobData | AnalyticsRefreshJobData>(
    MAINTENANCE_QUEUE_NAME,
    createQueueOptions(),
  );
}

export function addCleanupJob(
  queue: Queue<CleanupJobData | ReminderDispatchJobData | AnalyticsRefreshJobData>,
  data: CleanupJobData,
  options?: JobsOptions,
) {
  return queue.add(CLEANUP_RUN_JOB_NAME, data, mergeRetryPolicy(retryPolicies.maintenanceCleanup, options));
}

export function addReminderDispatchJob(
  queue: Queue<CleanupJobData | ReminderDispatchJobData | AnalyticsRefreshJobData>,
  data: ReminderDispatchJobData,
  options?: JobsOptions,
) {
  return queue.add(
    REMINDER_DISPATCH_JOB_NAME,
    data,
    mergeRetryPolicy(retryPolicies.maintenanceReminders, options),
  );
}

export function addAnalyticsRefreshJob(
  queue: Queue<CleanupJobData | ReminderDispatchJobData | AnalyticsRefreshJobData>,
  data: AnalyticsRefreshJobData,
  options?: JobsOptions,
) {
  return queue.add(
    ANALYTICS_REFRESH_JOB_NAME,
    data,
    mergeRetryPolicy(retryPolicies.analyticsRefresh, options),
  );
}
