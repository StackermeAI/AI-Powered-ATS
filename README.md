# AI-Powered-ATS

Monorepo scaffold for an AI-powered applicant tracking system.

## Structure

```text
AI-Powered-ATS/
├── apps/
│   ├── web/
│   └── api/
├── packages/
│   ├── db/
│   ├── ai/
│   ├── queue/
│   ├── types/
│   ├── utils/
│   └── config/
├── infra/
│   ├── docker/
│   ├── nginx/
│   └── scripts/
├── .env
├── package.json
├── turbo.json
└── README.md
```

## Observability

The API exposes uptime and metrics endpoints:

- `GET /api/health/live` for lightweight liveness checks.
- `GET /api/health/ready` for database, Redis, and queue readiness.
- `GET /api/health/metrics` for Prometheus-compatible metrics.

Optional environment variables:

- `SENTRY_DSN` sends server and worker exceptions to Sentry-compatible ingestion.
- `SENTRY_SAMPLE_RATE` controls exception sampling from `0` to `1`.
- `QUEUE_FAILURE_ALERT_WEBHOOK_URL` receives queue/job failure alerts as JSON.
- `UPTIME_CHECK_URLS` is a comma-separated list of external uptime monitor URLs to surface in health output.
- `APP_RELEASE`, `OBSERVABILITY_ENVIRONMENT`, and `OBSERVABILITY_SERVICE_NAME` enrich structured logs and error events.
