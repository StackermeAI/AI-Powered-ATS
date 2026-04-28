export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogContext = Record<string, unknown>;

export type StructuredLogger = {
  debug: (message: string, context?: LogContext) => void;
  error: (message: string, context?: LogContext, error?: unknown) => void;
  info: (message: string, context?: LogContext) => void;
  warn: (message: string, context?: LogContext) => void;
};

const REDACTED = "[redacted]";
const SENSITIVE_KEYS = [
  "authorization",
  "cookie",
  "password",
  "secret",
  "token",
  "apiKey",
  "api_key",
  "accessKey",
  "access_key",
];

function isSensitiveKey(key: string) {
  const lower = key.toLowerCase();
  return SENSITIVE_KEYS.some((sensitive) => lower.includes(sensitive.toLowerCase()));
}

function serializeError(error: unknown) {
  if (!(error instanceof Error)) {
    return error === undefined ? undefined : { message: String(error) };
  }

  return {
    message: error.message,
    name: error.name,
    stack: error.stack,
  };
}

function sanitize(value: unknown, depth = 0): unknown {
  if (depth > 6) {
    return "[truncated]";
  }

  if (value instanceof Error) {
    return serializeError(value);
  }

  if (Array.isArray(value)) {
    return value.map((entry) => sanitize(entry, depth + 1));
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, entry]) => [
        key,
        isSensitiveKey(key) ? REDACTED : sanitize(entry, depth + 1),
      ]),
    );
  }

  return value;
}

function write(level: LogLevel, message: string, context: LogContext, error?: unknown) {
  const payload = {
    ...context,
    level,
    message,
    timestamp: new Date().toISOString(),
    ...(error === undefined ? {} : { error: sanitize(error) }),
  };
  const line = JSON.stringify(sanitize(payload));

  if (level === "error") {
    console.error(line);
    return;
  }

  if (level === "warn") {
    console.warn(line);
    return;
  }

  console.log(line);
}

export function createStructuredLogger(baseContext: LogContext = {}): StructuredLogger {
  return {
    debug(message, context) {
      write("debug", message, { ...baseContext, ...context });
    },
    error(message, context, error) {
      write("error", message, { ...baseContext, ...context }, error);
    },
    info(message, context) {
      write("info", message, { ...baseContext, ...context });
    },
    warn(message, context) {
      write("warn", message, { ...baseContext, ...context });
    },
  };
}
