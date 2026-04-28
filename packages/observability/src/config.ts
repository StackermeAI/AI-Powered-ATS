export type ObservabilityConfig = {
  environment: string;
  release?: string;
  sentryDsn?: string;
  sentrySampleRate: number;
  serviceName: string;
  queueFailureAlertWebhookUrl?: string;
  uptimeCheckUrls: string[];
};

function optionalTrimmed(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function parseSampleRate(value: string | undefined) {
  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    return 1;
  }

  return Math.max(0, Math.min(1, parsed));
}

function parseCsv(value: string | undefined) {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function getObservabilityConfig(input: NodeJS.ProcessEnv = process.env): ObservabilityConfig {
  return {
    environment: optionalTrimmed(input.OBSERVABILITY_ENVIRONMENT) ?? optionalTrimmed(input.NODE_ENV) ?? "development",
    queueFailureAlertWebhookUrl: optionalTrimmed(input.QUEUE_FAILURE_ALERT_WEBHOOK_URL),
    release: optionalTrimmed(input.APP_RELEASE),
    sentryDsn: optionalTrimmed(input.SENTRY_DSN),
    sentrySampleRate: parseSampleRate(input.SENTRY_SAMPLE_RATE),
    serviceName: optionalTrimmed(input.OBSERVABILITY_SERVICE_NAME) ?? "ai-powered-ats",
    uptimeCheckUrls: parseCsv(input.UPTIME_CHECK_URLS),
  };
}
