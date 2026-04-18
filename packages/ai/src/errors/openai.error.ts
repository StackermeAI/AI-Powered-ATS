import {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
  RateLimitError,
} from "openai";

export type AiErrorCode =
  | "ai_configuration_error"
  | "ai_request_error"
  | "ai_response_format_error";

type AiErrorOptions = {
  cause?: unknown;
  operation?: string;
  retryable?: boolean;
  statusCode?: number;
};

export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly operation?: string;
  readonly retryable: boolean;
  readonly statusCode?: number;
  readonly cause?: unknown;

  constructor(code: AiErrorCode, message: string, options: AiErrorOptions = {}) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.operation = options.operation;
    this.retryable = options.retryable ?? false;
    this.statusCode = options.statusCode;
    this.cause = options.cause;
  }
}

export class AiConfigurationError extends AiError {
  constructor(message: string, options: Omit<AiErrorOptions, "retryable" | "statusCode"> = {}) {
    super("ai_configuration_error", message, options);
  }
}

export class AiRequestError extends AiError {
  constructor(message: string, options: AiErrorOptions = {}) {
    super("ai_request_error", message, options);
  }
}

export class AiResponseFormatError extends AiError {
  constructor(message: string, options: Omit<AiErrorOptions, "retryable" | "statusCode"> = {}) {
    super("ai_response_format_error", message, options);
  }
}

function buildRequestMessage(prefix: string, operation: string, detail?: string) {
  const suffix = detail ? ` ${detail}` : "";

  return `${prefix} during ${operation}.${suffix}`.trim();
}

export function toAiError(error: unknown, operation: string): AiError {
  if (error instanceof AiError) {
    return error;
  }

  if (error instanceof AuthenticationError) {
    return new AiRequestError(
      buildRequestMessage("OpenAI authentication failed", operation, error.message),
      {
        cause: error,
        operation,
        retryable: false,
        statusCode: error.status,
      },
    );
  }

  if (error instanceof RateLimitError) {
    return new AiRequestError(buildRequestMessage("OpenAI rate limit hit", operation, error.message), {
      cause: error,
      operation,
      retryable: true,
      statusCode: error.status,
    });
  }

  if (error instanceof APIConnectionTimeoutError) {
    return new AiRequestError(buildRequestMessage("OpenAI request timed out", operation), {
      cause: error,
      operation,
      retryable: true,
    });
  }

  if (error instanceof APIConnectionError) {
    return new AiRequestError(
      buildRequestMessage("OpenAI connection failed", operation, error.message),
      {
        cause: error,
        operation,
        retryable: true,
      },
    );
  }

  if (error instanceof APIError) {
    return new AiRequestError(
      buildRequestMessage("OpenAI request failed", operation, error.message),
      {
        cause: error,
        operation,
        retryable: typeof error.status === "number" ? error.status >= 500 : false,
        statusCode: error.status,
      },
    );
  }

  const message = error instanceof Error ? error.message : "Unknown AI request failure.";

  return new AiRequestError(buildRequestMessage("Unexpected AI error", operation, message), {
    cause: error,
    operation,
  });
}
