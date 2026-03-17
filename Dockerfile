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

# Ensure /app itself and all runtime-writable dirs are owned by django.
# WORKDIR creates /app as root; COPY --chown fixes contents but not the dir itself.
RUN mkdir -p /app/logs /app/staticfiles && chown -R django:django /app

USER django

EXPOSE 8000

# Healthcheck — curl the API root; replace with /health/ if you add a dedicated endpoint
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
    CMD curl -f http://localhost:8000/api/v1/health/ || exit 1

# Entry-point: a pure-Python Django management command.
# No shell scripts — no CRLF issues, no line-ending surprises.
# Override CMD in docker-compose to select the service mode.
ENTRYPOINT ["python", "manage.py", "start"]
CMD ["web"]