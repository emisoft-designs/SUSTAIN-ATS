#!/usr/bin/env bash
# docker.sh — Drop-in replacement for `docker compose` with automatic GPU detection.
#
# Detects whether an NVIDIA GPU is available on the host and automatically
# merges docker-compose.gpu.yaml (CUDA PyTorch) when one is found, or falls
# back to docker-compose.yaml alone (CPU PyTorch).
#
# Usage — identical to `docker compose`:
#   ./docker.sh up -d --build          # start all services (auto GPU/CPU)
#   ./docker.sh up -d --build --force-recreate
#   ./docker.sh down -v
#   ./docker.sh logs -f celery
#   ./docker.sh ps
#
# To force CPU even on a GPU host:
#   docker compose -f docker-compose.yaml up -d --build
#
# To force GPU:
#   docker compose -f docker-compose.yaml -f docker-compose.gpu.yaml up -d --build

set -euo pipefail

# Resolve the directory this script lives in so it works from any cwd.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

detect_gpu() {
    # Returns 0 (success) if an NVIDIA GPU is reachable, 1 otherwise.
    command -v nvidia-smi &>/dev/null || return 1
    nvidia-smi --query-gpu=name --format=csv,noheader &>/dev/null 2>&1 || return 1
    return 0
}

if detect_gpu; then
    GPU_NAME=$(nvidia-smi --query-gpu=name --format=csv,noheader 2>/dev/null | head -1)
    echo "[docker.sh] GPU detected: ${GPU_NAME}"
    echo "[docker.sh] Using CUDA worker image (TORCH_VARIANT=cu124)"
    exec docker compose \
        -f "${SCRIPT_DIR}/docker-compose.yaml" \
        -f "${SCRIPT_DIR}/docker-compose.gpu.yaml" \
        "$@"
else
    echo "[docker.sh] No NVIDIA GPU detected — using CPU worker image (TORCH_VARIANT=cpu)"
    exec docker compose \
        -f "${SCRIPT_DIR}/docker-compose.yaml" \
        "$@"
fi
