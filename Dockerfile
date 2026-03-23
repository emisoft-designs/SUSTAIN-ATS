# =============================
# Dockerfile — Web / Beat (lean image, no ML/PyTorch)
#
# Used by:  web, celery-beat
# Size:     ~400–600 MB
#
# For the Celery worker that runs ML inference, see Dockerfile.worker.
# =============================

# =============================
# Stage 1 — Builder
# =============================
FROM python:3.13-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

# Install uv
COPY --from=ghcr.io/astral-sh/uv:0.10.9 /uv /uvx /bin/

# Install dependencies (cached layer — only invalidated when lock file changes)
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-install-project --no-dev

# Copy full project and install it into the venv
COPY . /app/
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev

# =============================
# Stage 2 — Runtime
# =============================
FROM python:3.13-slim AS runtime

WORKDIR /app

# Only runtime library needed (no compiler)
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Non-root user for security
RUN groupadd --gid 1001 django && \
    useradd  --uid 1001 --gid django --shell /bin/bash --create-home django

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"

# Copy built artefacts from builder
COPY --from=builder --chown=django:django /app /app

RUN mkdir -p /app/logs /app/staticfiles && \
    chown -R django:django /app

USER django

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=180s --retries=3 \
    CMD curl -f http://localhost:8000/api/v1/health/ || exit 1

ENTRYPOINT ["python", "manage.py", "start"]
CMD ["web"]
