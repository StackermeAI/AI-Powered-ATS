#!/usr/bin/env sh
set -eu

SCRIPT_DIR="$(CDPATH= cd -- "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(CDPATH= cd -- "$SCRIPT_DIR/../.." && pwd)"

cd "$PROJECT_ROOT"

echo "Building and starting AI-Powered-ATS services..."
docker compose -f infra/docker/docker-compose.yml up --build -d

echo "Deployment complete."
