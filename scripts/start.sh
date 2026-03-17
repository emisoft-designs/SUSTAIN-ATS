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
