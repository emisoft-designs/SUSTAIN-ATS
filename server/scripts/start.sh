#!/usr/bin/env bash
# scripts/start.sh — Container entrypoint
#
# Usage:  start.sh <mode>
#   web     — wait for DB → migrate → collectstatic → daphne (ASGI)
#   worker  — wait for DB → celery worker
#   beat    — wait for DB → celery beat
#
# The mode is passed as CMD in docker-compose, so:
#   web service:          command: web
#   celery worker:        command: worker
#   celery beat:          command: beat

set -euo pipefail

MODE="${1:-web}"

echo "[start] mode=$MODE"

# ── 1. Wait for Postgres ───────────────────────────────────────────────────
python manage.py wait_for_db

# If wait_for_db fell back to the pooler it writes /tmp/db_override.env so
# the server process (daphne/celery) picks up the correct DB_HOST/PORT/USER.
# Without this, daphne starts a new process that reads DB_HOST from env
# (still the IPv6 direct host) and ignores the in-process patch.
if [ -f /tmp/db_override.env ]; then
    echo "[start] Applying DB fallback overrides..."
    # shellcheck source=/dev/null
    . /tmp/db_override.env
fi

case "$MODE" in

  web)
    # ── 2. Apply migrations (idempotent — safe to run on every startup) ───
    echo "[start] Running migrations..."
    python manage.py migrate --noinput

    # ── 3. Collect static files ───────────────────────────────────────────
    echo "[start] Collecting static files..."
    python manage.py collectstatic --noinput --clear

    # ── 4. Start Daphne (ASGI — handles HTTP + WebSocket) ─────────────────
    echo "[start] Starting Daphne..."
    exec daphne \
      -b 0.0.0.0 \
      -p 8000 \
      --access-log - \
      config.asgi:application
    ;;

  worker)
    echo "[start] Starting Celery worker..."
    exec celery -A config.celery worker \
      --loglevel=info \
      --concurrency=4 \
      --max-tasks-per-child=500
    ;;

  beat)
    echo "[start] Starting Celery beat..."
    exec celery -A config.celery beat \
      --loglevel=info
    ;;

  *)
    echo "[start] Unknown mode: '$MODE'. Valid modes: web | worker | beat"
    exit 1
    ;;

esac
