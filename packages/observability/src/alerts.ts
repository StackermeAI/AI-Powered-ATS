import { getObservabilityConfig } from "./config";
import { createStructuredLogger } from "./logger";
import { metrics } from "./metrics";

const logger = createStructuredLogger({ component: "alerts" });

export type QueueFailureAlert = {
  attemptsMade: number;
  error: string;
  jobId: string;
  jobName: string;
  queueName: string;
  retryLimit: number;
  timestamp: string;
};

export async function sendQueueFailureAlert(alert: QueueFailureAlert) {
  metrics.counter("queue_job_failures_total", "Total failed queue jobs", {
    job_name: alert.jobName,
    queue: alert.queueName,
  });

  const config = getObservabilityConfig();

  if (!config.queueFailureAlertWebhookUrl) {
    logger.error("Queue job failed", { alert });
    return;
  }

  try {
    await fetch(config.queueFailureAlertWebhookUrl, {
      body: JSON.stringify({
        event: "queue.job_failed",
        service: config.serviceName,
        ...alert,
      }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    });
  } catch (error) {
    logger.error("Queue failure alert webhook failed", { alert }, error);
  }
}
