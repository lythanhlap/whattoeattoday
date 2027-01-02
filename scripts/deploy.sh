#!/usr/bin/env bash
set -euo pipefail

# Safe deployment script for Staging and Production hosts.
# Usage:
#   ENV_FILE=.env.staging IMAGE_TAG=<sha> ./scripts/deploy.sh
#   ENV_FILE=.env.production IMAGE_TAG=<sha> ./scripts/deploy.sh
#   ENV_FILE=.env.production IMAGE_TAG=<prev-sha> ./scripts/deploy.sh --skip-backup

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.production}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_BACKUPS="${KEEP_BACKUPS:-10}"
SKIP_BACKUP="false"

for arg in "$@"; do
  if [[ "$arg" == "--skip-backup" ]]; then
    SKIP_BACKUP="true"
  fi
done

if [[ ! -f "$ENV_FILE" ]]; then
  echo "ERROR: Environment file '$ENV_FILE' was not found." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$ENV_FILE"
set +a

export IMAGE_TAG="${IMAGE_TAG:-latest}"
COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-bepnha}"
export COMPOSE_PROJECT_NAME

compose() {
  docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "$@"
}

echo "==> Deploying Bếp Nhà (${COMPOSE_PROJECT_NAME}) with IMAGE_TAG=${IMAGE_TAG}"

# 1. Backup PostgreSQL before running migrations if postgres is already running.
if [[ "$SKIP_BACKUP" != "true" ]] && [[ -n "$(compose ps -q postgres 2>/dev/null || true)" ]]; then
  mkdir -p "$BACKUP_DIR"
  STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
  BACKUP_FILE="${BACKUP_DIR}/db-${STAMP}.dump"
  echo "==> Creating pre-migration database backup at ${BACKUP_FILE}"
  compose exec -T postgres pg_dump -Fc -U "${POSTGRES_USER:-postgres}" "${POSTGRES_DB:-recipe_community}" > "$BACKUP_FILE"
  ls -1t "${BACKUP_DIR}"/db-*.dump 2>/dev/null | tail -n +"$((KEEP_BACKUPS + 1))" | xargs -r rm -f
fi

# 2. Pull immutable images from GHCR.
echo "==> Pulling container images..."
compose pull server client media-cleanup-worker

# 3. Ensure backing data services are healthy, then run Prisma migrations (never prisma db push / seed).
echo "==> Ensuring PostgreSQL and Redis are healthy..."
compose up -d postgres redis

echo "==> Applying Prisma migrations..."
compose run --rm migrate

# 4. Roll out application services.
echo "==> Starting server, client, and media-cleanup-worker..."
compose up -d --remove-orphans server client media-cleanup-worker

# 5. Smoke-check readiness and web frontend.
WEB_PORT="${WEB_PORT:-80}"
echo "==> Waiting for readiness check on http://127.0.0.1:${WEB_PORT}/api/v1/health/ready ..."
READY="false"
for _ in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:${WEB_PORT}/api/v1/health/ready" >/dev/null 2>&1 \
    && curl -fsS "http://127.0.0.1:${WEB_PORT}/nginx-health" >/dev/null 2>&1; then
    READY="true"
    break
  fi
  sleep 2
done

if [[ "$READY" != "true" ]]; then
  echo "ERROR: Deployment failed readiness smoke check!" >&2
  echo "Inspect logs with: docker compose -f ${COMPOSE_FILE} --env-file ${ENV_FILE} logs --tail=100 server client" >&2
  echo "Rollback command:  ENV_FILE=${ENV_FILE} IMAGE_TAG=<previous-git-sha> ./scripts/deploy.sh --skip-backup" >&2
  exit 1
fi

echo "==> Deployment succeeded for IMAGE_TAG=${IMAGE_TAG}."
