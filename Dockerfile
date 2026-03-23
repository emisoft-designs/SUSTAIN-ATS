# =============================
# Dockerfile — Web / Beat
# =============================

FROM python:3.11-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.10.9 /uv /bin/

COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-install-project --no-dev

COPY . .
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev

# =============================
# Runtime
# =============================
FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 curl \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1001 django

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

# Copy ONLY what is needed
COPY --from=builder --chown=django:django /app /app

# Create only required writable dirs
RUN mkdir -p /app/logs /app/staticfiles

USER django

EXPOSE 8000

HEALTHCHECK CMD curl -f http://localhost:8000/api/v1/health/ || exit 1

ENTRYPOINT ["python", "manage.py", "start"]
CMD ["web"]