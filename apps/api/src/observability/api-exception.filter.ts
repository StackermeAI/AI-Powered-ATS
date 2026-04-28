import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from "@nestjs/common";
import { captureException, createStructuredLogger, metrics } from "@ai-powered-ats/observability";

type ResponseLike = {
  status(code: number): {
    json(payload: unknown): void;
  };
};

type RequestLike = {
  method?: string;
  originalUrl?: string;
  url?: string;
};

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = createStructuredLogger({ component: "exceptions", runtime: "api" });

  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestLike>();
    const response = http.getResponse<ResponseLike>();
    const status = exception instanceof HttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const route = request.originalUrl ?? request.url ?? "unknown";
    const method = request.method ?? "UNKNOWN";

    metrics.counter("http_exceptions_total", "Total HTTP exceptions", {
      method,
      route,
      status_code: status,
    });

    this.logger.error("Request failed", {
      method,
      route,
      statusCode: status,
    }, exception);

    if (status >= 500) {
      void captureException(exception, {
        method,
        route,
        runtime: "api",
        statusCode: status,
      });
    }

    response.status(status).json({
      error: status >= 500 ? "Internal Server Error" : "Request failed",
      message: exception instanceof HttpException ? exception.message : "Unexpected error",
      statusCode: status,
      timestamp: new Date().toISOString(),
    });
  }
}
