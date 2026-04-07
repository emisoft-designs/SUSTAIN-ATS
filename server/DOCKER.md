# Docker Guide — SUSTAIN-ATS Server

## Overview

The server uses two purpose-built images to keep sizes minimal:

| Image | Dockerfile | Used by | Approx. size |
|---|---|---|---|
| Lean (no ML) | `Dockerfile` | `web`, `celery-beat` | ~450 MB |
| Worker CPU | `Dockerfile.worker` (`TORCH_VARIANT=cpu`) | `celery` | ~1.5 GB |
| Worker GPU | `Dockerfile.worker` (`TORCH_VARIANT=cu124`) | `celery` | ~8–10 GB |

The Celery worker is the only service that runs ML inference (`sentence-transformers` / PyTorch). The web server and beat scheduler use the lean image with no ML dependencies.

---

## Quick Start

### Automatic (recommended)

`docker.sh` detects whether an NVIDIA GPU is available and selects the right Compose configuration automatically:

```bash
chmod +x docker.sh       # first time only (Linux/macOS/WSL2)
./docker.sh up -d --build
```

### Manual CPU

```bash
docker compose up -d --build
```

### Manual GPU

```bash
docker compose -f docker-compose.yaml -f docker-compose.gpu.yaml up -d --build
```

---

## Compose Files

| File | Purpose |
|---|---|
| `docker-compose.yaml` | Base configuration — all services, CPU worker by default |
| `docker-compose.gpu.yaml` | GPU overlay — overrides `celery` build arg to `cu124` and adds NVIDIA device reservation |
| `docker-compose.override.yaml` | Dev overlay — auto-merged by `docker compose up`; live source mounts, port 8000 exposed |

Compose merges files in order: each subsequent file overrides or extends the previous one. Fields that are maps (like `build.args`, `environment`, `volumes`) are merged; scalar fields (like `command`) are replaced.

---

## docker.sh — Auto-detection Script

`docker.sh` is a drop-in replacement for `docker compose`. It probes `nvidia-smi` at startup and selects the correct Compose stack:

```
nvidia-smi succeeds  →  docker compose -f docker-compose.yaml -f docker-compose.gpu.yaml
nvidia-smi fails     →  docker compose -f docker-compose.yaml
```

All standard `docker compose` subcommands and flags pass through unchanged:

```bash
./docker.sh up -d --build
./docker.sh up -d --build --force-recreate
./docker.sh down -v
./docker.sh logs -f celery
./docker.sh ps
./docker.sh exec web python manage.py shell
```

To force CPU on a GPU host, call `docker compose` directly without the GPU overlay:

```bash
docker compose -f docker-compose.yaml up -d --build
```

---

## Dockerfiles

### `Dockerfile` — Lean image (web, celery-beat)

Multi-stage build:

1. **Builder** — installs `build-essential` + `libpq-dev`, runs `uv sync --no-dev` (no ML group, no dev group).
2. **Runtime** — `python:3.13-slim` + `libpq5` + `curl` only. Copies the compiled venv from the builder.

No PyTorch, no `sentence-transformers`, no HuggingFace model. Result is ~450 MB.

### `Dockerfile.worker` — ML worker image (celery)

Accepts a build argument:

```
ARG TORCH_VARIANT=cpu    # cpu | cu124 | cu121 | cu118
```

Multi-stage build with five ordered layers optimised for cache reuse:

| Layer | Invalidated when |
|---|---|
| 1. Base deps (`uv sync --no-dev`) | `uv.lock` changes |
| 2. PyTorch install (pip, variant index) | `TORCH_VARIANT` build arg changes |
| 3. ML stack (`sentence-transformers`, `transformers`, etc.) | PyTorch layer changes |
| 4. Project source (`uv sync`) | Application code changes |
| 5. HuggingFace model download | ML stack layer changes |

Changing application code only invalidates layers 4–5, leaving the expensive PyTorch and ML layers cached.

#### CUDA variant reference

| `TORCH_VARIANT` | CUDA version | Driver requirement |
|---|---|---|
| `cpu` | None | No GPU needed |
| `cu124` | CUDA 12.4 | Driver ≥ 550 |
| `cu121` | CUDA 12.1 | Driver ≥ 530 |
| `cu118` | CUDA 11.8 | Driver ≥ 450 |

To change the CUDA variant for GPU builds, edit the `args` block in `docker-compose.gpu.yaml`:

```yaml
services:
  celery:
    build:
      args:
        TORCH_VARIANT: cu121   # change here
```

---

## Services

### `redis`

- Image: `redis:7-alpine`
- Persistent volume: `redis_data`
- Used as broker, result backend, cache, and channel layer

### `nginx`

- Image: `nginx:1.27-alpine`
- Listens on port `80` (the only externally exposed HTTP port)
- Serves static and media files directly; proxies everything else to `web`
- Requires `./nginx/nginx.conf` to exist

### `web`

- Built from `Dockerfile` (lean, no ML)
- Runs Django/Daphne ASGI (HTTP + WebSocket)
- Not exposed directly — all traffic goes through nginx
- Writes static files to the `staticfiles_data` shared volume

### `celery`

- Built from `Dockerfile.worker` (ML image)
- Runs inference tasks (CV parsing, embedding generation)
- CPU by default; GPU via `docker-compose.gpu.yaml` or `docker.sh`

### `celery-beat`

- Built from `Dockerfile` (lean, no ML)
- Schedules periodic tasks only — no inference, no PyTorch needed

---

## Dependency Groups

`pyproject.toml` uses uv dependency groups to control what gets installed per image:

```toml
[dependency-groups]

dev = [
    "factory-boy", "faker",
    "pytest", "pytest-django",
    "watchdog",
]

ml = [
    "sentence-transformers",
]
```

- `uv sync --no-dev` — installs only `[project].dependencies` (used by both Dockerfiles)
- The `ml` group is installed separately via `pip` in `Dockerfile.worker` after PyTorch is pre-installed
- Dev group packages are never installed in any production image

---

## Volumes

| Volume | Shared by | Purpose |
|---|---|---|
| `redis_data` | redis | Redis AOF persistence |
| `logs_data` | web, celery, celery-beat | Application logs |
| `media_data` | web, nginx | User-uploaded files |
| `staticfiles_data` | web, nginx | Collected Django static files |

---

## Development

The `docker-compose.override.yaml` is automatically merged by `docker compose up`. It:

- Mounts the local source directory into `web` and `celery` for live reload
- Preserves the container's `.venv` and `.cache` via anonymous volumes (so the host filesystem doesn't overwrite the pre-built venv or downloaded HF model)
- Exposes port `8000` for direct Daphne access (bypassing nginx)
- Sets `DEBUG=True` on `web`

```bash
# Start dev stack (CPU, live reload)
docker compose up --build

# Access points in dev:
#   http://localhost/      → nginx (mirrors prod/K8s flow)
#   http://localhost:8000/ → Daphne directly (for debugging)
```

`celery-beat` does not get a source mount in dev — it reads task schedules only and doesn't benefit from live reload.

---

## First-Time Setup

After cloning or after changes to `pyproject.toml`, regenerate the lockfile before building:

```bash
cd server
uv lock
```

Then build and start:

```bash
./docker.sh up -d --build
```

---

## Common Commands

```bash
# Start all services (auto GPU/CPU detection)
./docker.sh up -d --build

# Force recreate all containers
./docker.sh up -d --build --force-recreate

# Tail logs
docker compose logs -f celery
docker compose logs -f web

# Run a Django management command
docker compose exec web python manage.py shell
docker compose exec web python manage.py migrate

# Scale web replicas (simulate K8s load balancing)
docker compose up --scale web=3

# Stop all services (keep volumes)
docker compose down

# Stop all services and delete volumes
docker compose down -v

# Rebuild a single service
docker compose build celery
docker compose up -d --no-deps celery
```

---

## GPU Host Requirements

To run the CUDA worker image:

1. Install the NVIDIA driver for your GPU (driver ≥ 550 for `cu124`)
2. Install [nvidia-container-toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html)
3. Verify Docker can see the GPU:
   ```bash
   docker run --rm --gpus all nvidia/cuda:12.4.0-base-ubuntu22.04 nvidia-smi
   ```
4. Run via `docker.sh` or the explicit GPU compose command — no other changes needed

---

## Troubleshooting

**`uv sync --locked` fails during build**

The lockfile is out of sync with `pyproject.toml`. Regenerate it:
```bash
uv lock
```
Then rebuild the image.

**`docker.sh` always picks CPU even on a GPU host**

Check that `nvidia-smi` is accessible from the shell running the script:
```bash
nvidia-smi --query-gpu=name --format=csv,noheader
```
If this fails, the NVIDIA driver or container toolkit is not properly installed.

**CUDA version mismatch error inside the container**

Change `TORCH_VARIANT` in `docker-compose.gpu.yaml` to match your driver:
```yaml
TORCH_VARIANT: cu121   # or cu118 for older drivers
```
See the CUDA variant reference table above.

**Web container fails healthcheck on startup**

The default `start_period` is 60 s (90 s in dev). If migrations are slow on first boot, increase `start_period` in `docker-compose.override.yaml`:
```yaml
healthcheck:
  start_period: 120s
```
