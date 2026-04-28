import { randomUUID } from "node:crypto";
import { getObservabilityConfig } from "./config";
import { createStructuredLogger } from "./logger";

type CaptureContext = Record<string, unknown>;

const logger = createStructuredLogger({ component: "error-tracking" });

function parseDsn(dsn: string) {
  const parsed = new URL(dsn);
  const projectId = parsed.pathname.replace(/^\//, "");
  const publicKey = parsed.username;

  if (!projectId || !publicKey) {
    throw new Error("SENTRY_DSN must include a public key and project id");
  }

  return {
    dsn,
    endpoint: `${parsed.protocol}//${parsed.host}/api/${projectId}/envelope/`,
    publicKey,
  };
}

function normalizeException(error: unknown) {
  if (error instanceof Error) {
    return {
      type: error.name,
      value: error.message,
      stacktrace: error.stack
        ? {
            frames: error.stack.split("\n").slice(1).map((line) => ({ function: line.trim() })),
          }
        : undefined,
    };
  }

  return {
    type: "Error",
    value: String(error),
  };
}

export async function captureException(error: unknown, context: CaptureContext = {}) {
  const config = getObservabilityConfig();

  if (!config.sentryDsn || Math.random() > config.sentrySampleRate) {
    return;
  }

  try {
    const sentry = parseDsn(config.sentryDsn);
    const eventId = randomUUID().replace(/-/g, "");
    const event = {
      event_id: eventId,
      environment: config.environment,
      exception: {
        values: [normalizeException(error)],
      },
      extra: context,
      level: "error",
      platform: "node",
      release: config.release,
      server_name: config.serviceName,
      timestamp: Date.now() / 1000,
    };
    const envelope = [
      JSON.stringify({ dsn: sentry.dsn, event_id: eventId, sent_at: new Date().toISOString() }),
      JSON.stringify({ type: "event" }),
      JSON.stringify(event),
    ].join("\n");

    await fetch(sentry.endpoint, {
      body: envelope,
      headers: {
        "Content-Type": "application/x-sentry-envelope",
        "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${sentry.publicKey}, sentry_client=ai-powered-ats/0.1.0`,
      },
      method: "POST",
    });
  } catch (trackingError) {
    logger.warn("Failed to send error tracking event", { trackingError });
  }
}

export function registerProcessErrorTracking(context: CaptureContext = {}) {
  process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled promise rejection", context, reason);
    void captureException(reason, { ...context, source: "unhandledRejection" });
  });

  process.on("uncaughtException", (error) => {
    logger.error("Uncaught exception", context, error);
    void captureException(error, { ...context, source: "uncaughtException" });
  });
}
