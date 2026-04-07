# =============================
# Dockerfile — Web / Beat
# =============================

FROM python:3.13-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.10.9 /uv /bin/

# Force uv to use the system Python from this base image instead of
# downloading its own managed Python distribution.  Without this, uv
# installs Python under ~/.local/share/uv/python/cpython-3.13.x-.../ and
# creates the venv with symlinks pointing there.  That path does not exist
# in the runtime stage, so /app/.venv/bin/python is a dangling symlink and
# every `python` invocation fails with "No module named 'django'".
ENV UV_PYTHON_PREFERENCE=only-system

COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-install-project --no-dev

COPY . .
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev

# =============================
# Runtime
# =============================
FROM python:3.13-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 curl \
    && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1001 django

# Make uv available in the runtime stage too (single package manager throughout).
COPY --from=ghcr.io/astral-sh/uv:0.10.9 /uv /bin/

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    UV_PYTHON_PREFERENCE=only-system

# Copy ONLY what is needed
COPY --from=builder --chown=django:django /app /app

# logs/ and staticfiles/ are not in the builder image, so they're not included
# in the COPY above.  Create them here and hand ownership to the django user
# so the process (which runs as django, not root) can write to them at runtime.
RUN mkdir -p /app/logs /app/staticfiles \
 && chown -R django:django /app/logs /app/staticfiles

# Bake static files into the image so WhiteNoise can serve them from every
# replica without a shared volume or a separate collectstatic Cloud Run Job.
#
# DJANGO_SECRET_KEY: collectstatic does not hit the database or sign cookies —
#   a dummy value is sufficient and safe here.
# DJANGO_SETTINGS_MODULE: explicitly set in case the entrypoint hasn't run yet.
# --noinput: non-interactive; required in CI/build environments.
#
# Files land in /app/staticfiles (STATIC_ROOT).  WhiteNoise reads them at
# startup and serves pre-compressed variants with immutable Cache-Control headers.
USER django
RUN DJANGO_SECRET_KEY=build-time-placeholder \
    python manage.py collectstatic --noinput

EXPOSE 8000

HEALTHCHECK CMD curl -f http://localhost:8000/api/v1/health/ || exit 1

ENTRYPOINT ["python", "manage.py", "start"]
CMD ["web"]