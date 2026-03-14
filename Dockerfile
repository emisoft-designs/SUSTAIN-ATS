# =============================
# Stage 1 — Builder
# =============================
FROM python:3.13-slim AS builder

# Create the app directory
RUN mkdir /app

# Set the working directory inside the container
WORKDIR /app

# The installer requires curl (and certificates) to download the release archive
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \ 
    && rm -rf /var/lib/apt/lists/*

COPY --from=ghcr.io/astral-sh/uv:0.10.9 /uv /uvx /bin/

# Copy dependency files first (better caching)
COPY pyproject.toml uv.lock ./

# Install dependencies only
RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --locked --no-install-project --no-dev


# Copy project
COPY . /app/

# Install project into environment
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --locked --no-dev


# # =============================
# # Stage 2 — Runtime
# # =============================
FROM python:3.13-slim AS runtime

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/app/.venv/bin:$PATH"

# Copy virtual environment and project
COPY --from=builder /app /app

EXPOSE 8000

ENTRYPOINT ["bash", "/app/scripts/start.sh"]







# COPY --from=ghcr.io/astral-sh/uv:0.4.30 /uv /uvx /usr/local/bin/

# ENV VIRTUAL_ENV=/opt/venv
# RUN uv venv $VIRTUAL_ENV
# ENV PATH="$VIRTUAL_ENV/bin:$PATH"

# COPY pyproject.toml uv.lock ./
# RUN uv sync --frozen --no-dev


# # =============================
# # Stage 2 — Runtime
# # =============================
# FROM python:3.12-slim AS runtime

# WORKDIR /app

# RUN apt-get update && apt-get install -y --no-install-recommends \
#     libpq5 \
#     curl \
#     && rm -rf /var/lib/apt/lists/*

# COPY --from=builder /opt/venv /opt/venv

# ENV PATH="/opt/venv/bin:$PATH"
# ENV PYTHONUNBUFFERED=1
# ENV PYTHONDONTWRITEBYTECODE=1
# ENV PYTHONPATH="/app"

# RUN useradd -m django

# COPY --chown=django:django . .

# USER django
# EXPOSE 8000