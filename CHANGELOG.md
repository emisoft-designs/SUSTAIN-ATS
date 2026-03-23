# SUSTAIN-ATS Server — Changelog

All notable changes to the server are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versions follow [Semantic Versioning](https://semver.org/).

---

## [2.1.0] — 2026-03-23

### CI/CD & Infrastructure

#### Added
- `.github/workflows/deploy.yml` — full GitHub Actions pipeline for Google Cloud Run.
  Triggers on push to `main`. Steps in order:
  1. Checkout
  2. Authenticate to GCP (`GCP_SA_KEY` service-account secret)
  3. Setup Cloud SDK
  4. Configure Docker with `gcloud` credential helper
  5. Build Docker image from `./server` and push to `gcr.io/<PROJECT_ID>/sustain-ats-server`
     with both `:latest` and `:<git-sha>` tags
  6. Run database migrations via a Cloud Run Job (`manage.py migrate --noinput`)
  7. Collect static files via a Cloud Run Job (`manage.py collectstatic --noinput --clear`)
  8. Create superadmin via a Cloud Run Job (`manage.py create_superadmin`) — idempotent
  9. Deploy the Cloud Run service with all environment variables injected as secrets
  10. Print the deployed service URL
- `core/management/commands/create_superadmin.py` — idempotent management command that
  creates the first superadmin from `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FIRSTNAME`,
  `ADMIN_LASTNAME` environment variables. Uses `UserManager.create_superuser()` (sets
  `is_staff=True`, `is_superuser=True`, `role=SUPER_ADMIN`, usable Django-admin password).
  Safe to re-run — skips silently if the email already exists.

#### Changed
- `config/settings.py` — Redis configuration updated from Docker-internal
  `redis://redis:6379` to three separate Upstash TLS instances (`rediss://`):
  - `REDIS_URL` — cache (`django_redis`) and Django Channels layer
  - `CELERY_BROKER_URL` — dedicated Celery task queue instance
  - `CELERY_RESULT_BACKEND` — dedicated Celery result storage instance
- `config/settings.py` — Added Upstash REST API settings per database:
  `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (cache/channels),
  `UPSTASH_BROKER_REST_URL`, `UPSTASH_BROKER_REST_TOKEN` (broker),
  `UPSTASH_BACKEND_REST_URL`, `UPSTASH_BACKEND_REST_TOKEN` (result backend).
- `config/settings.py` — Removed unused `import dj_database_url` (the
  `dj_database_url`-based DATABASES config is commented out; import was dead code).

---

## [2.0.0] — 2026-03-22

### Docker & Infrastructure

#### Added
- `Dockerfile.worker` — dedicated ML worker image with `ARG TORCH_VARIANT=cpu|cu124|cu121`.
  Installs PyTorch from the correct index *before* `sentence-transformers` so the dependency
  resolver never pulls the wrong CUDA/CPU wheel.
- `docker-compose.gpu.yaml` — overlay that switches the celery worker to CUDA PyTorch and
  adds the `nvidia` device reservation. Merge with `docker compose -f … -f …`.
- `docker.sh` — drop-in replacement for `docker compose`. Probes `nvidia-smi` at startup
  and automatically merges the GPU overlay when an NVIDIA GPU is found; falls back to CPU.
- CPU-only PyTorch as the default for the worker image (~200 MB vs ~2.5 GB CUDA wheel),
  reducing the celery image from ~12 GB to ~1.5 GB.

#### Changed
- `Dockerfile` now builds a **lean image** (no ML/PyTorch). Used by `web` and `celery-beat`.
  Estimated size: ~400–600 MB (down from ~12 GB).
- `docker-compose.yaml` — `web` and `celery-beat` use the lean `Dockerfile`;
  `celery` uses `Dockerfile.worker` (CPU by default).
- `docker-compose.override.yaml` — `celery` override now explicitly references
  `Dockerfile.worker` so dev and prod share the same ML image shape.
- `.dockerignore` — added `docker-compose*.yaml` and `docker.sh` to prevent them from
  leaking into the build context.
- `pyproject.toml` — reorganised dependency groups:
  - `[dependency-groups] dev` — `pytest`, `pytest-django`, `factory-boy`, `faker`, `watchdog`.
    These are now excluded from all production images (`uv sync --no-dev`).
  - `[dependency-groups] ml` — `sentence-transformers`. Installed separately in the worker
    image after PyTorch so the variant (CPU/CUDA) can be controlled by build arg.

#### Docs
- Added `DOCKER.md` — comprehensive Docker guide covering image sizes, `docker.sh` usage,
  Compose file merging, service descriptions, volume map, GPU host requirements,
  and a troubleshooting section.

---

### `apps/users` — Performance, Security & Correctness

#### `models.py`
- **Added** composite DB index `(is_pending_deletion, deletion_scheduled_at)` on `Account`.
  The daily `cleanup_pending_deletions` Celery task filters both columns together;
  without a composite index Postgres performs a full table scan on every run.
- **Removed** stale duplicate commented-out `supabase_uid` field declaration (dead code).
- **Refactored** `UserPreference.get_defaults` — unwrapped 160-character one-liner into
  a readable multi-line dict.

#### `authentication.py`
- **Performance** — `_get_or_create_user` now uses `only(*_USER_FIELDS)` to select only
  the 12 fields required by the rest of the stack instead of fetching the full row on
  every authenticated request.
- **Performance** — Added per-instance request cache keyed by `supabase_uid`. DRF can
  call `authenticate()` more than once per request (auth + permission checks); the cache
  eliminates duplicate DB round-trips within the same request lifecycle.
- **Security fix** — `get_or_create` bypasses `UserManager.create_user`, leaving
  auto-provisioned users with an empty password string rather than a proper unusable
  sentinel (`!` prefix). Fixed: `set_unusable_password()` + `save()` now only execute
  on the `created=True` branch.

#### `views.py`
- **Moved** `import jwt as pyjwt` and `import time` from inside `_try_silent_refresh`
  to module level — importing inside a function re-runs the import machinery on every call.
- **Moved** `from .models import UserPreference` to module level — same app, no circular
  import risk.
- **Added** `from django.core.exceptions import ObjectDoesNotExist` at module level.
- **Fixed** `_get_role_profile` — replaced `objects.get()` + broad `except Exception`
  with `filter().first()`. `get()` raises `DoesNotExist` which was silently swallowed;
  real errors are now logged at `WARNING` level instead of disappearing.
- **Performance** — `UserViewSet.queryset` now uses `defer("deletion_executed_at",
  "last_login")` to skip fields never rendered in list or detail views.
- **Fixed** `update_preferences` — `.save()` returns the updated instance; the response
  now reuses that instance directly instead of instantiating a second `UserPreferenceSerializer`
  for the same data (eliminated one redundant serialization).
- **Removed** lazy `from .models import UserPreference` inside action methods (moved to
  module level, as above).

#### `services.py`
- **Security** — Removed Django password sync from `confirm_password_reset`. Authentication
  is 100% Supabase; storing a usable Django password hash creates an unnecessary credential
  attack surface. The user lookup is retained (for email resolution) but limited to
  `only("id", "email")`.
- **Removed** large dead-code comment block (the "PREVIOUS FLOW" that documented the old
  Supabase-first registration path). The new signal-based path has been stable for multiple
  releases.
- **Refactored** `execute_deletion` — replaced `lambda _safe` with direct `[:n]` slicing.

#### `signals.py`
- **Performance** — `_create_supabase_auth` is now dispatched as a Celery task
  (`provision_supabase_user.delay(...)`) rather than running synchronously inside the
  `post_save` signal. The Supabase HTTP call previously blocked the web request thread
  on every registration. A synchronous fallback is retained for environments where the
  Celery broker is unavailable (e.g. unit tests).
- **Consistency** — All `logger.*` calls now use the structured `extra={"key": value}`
  pattern consistently, making logs machine-parseable by log aggregators (previously mixed
  f-string interpolation and structured logging).

#### `tasks.py`
- **Added** `provision_supabase_user` — async task that handles Supabase Auth user
  provisioning. Configured with `autoretry_for=(Exception,)`, `retry_backoff=True`,
  `retry_jitter=True`, `retry_backoff_max=120`, `max_retries=5`, and `acks_late=True`
  for resilience against transient network errors and worker crashes.
- **Fixed** `cleanup_pending_deletions` — replaced `count()` + iterate with `exists()` +
  iterate. `count()` issues a `SELECT COUNT(*)` that was discarded after the check;
  `exists()` is a `SELECT 1 LIMIT 1` — significantly cheaper on large tables.
- **Added** `chunk_size=100` to `iterator()` — without `chunk_size`, Django buffers the
  entire result set in memory before the loop starts; `chunk_size` enables a true
  server-side cursor.
- **Added** `autoretry_for`, `retry_backoff`, and `acks_late=True` to
  `cleanup_pending_deletions` — transient network errors (Supabase delete, DB write)
  previously caused silent task failure with no retry.

---

## [1.0.0] — Initial release

Initial production-ready release of the SUSTAIN-ATS Django server.

### Features
- Supabase JWT authentication (`SupabaseJWTAuthentication`) with RS256/HS256 auto-detection
  and JWKS public key caching. httpOnly cookie support for browser clients alongside
  `Authorization: Bearer` header support for API/mobile clients.
- `Account` model with UUID PK, `supabase_uid` foreign link, role-based access
  (`super_admin`, `admin`, `board`, `recruiter`, `interviewer`, `candidate`), and
  30-day grace-period soft-deletion.
- `UserPreference` model with per-role defaults (theme, language, timezone, email cadence,
  privacy settings, job alert filters, dashboard layout).
- Role-profile auto-creation via `post_save` signal (CandidateProfile, RecruiterProfile,
  InterviewerProfile, BoardMemberProfile, AdminProfile).
- `AuthService` — register, login, token refresh, logout, password reset (implicit + PKCE
  flows), admin user creation.
- `AccountDeletionService` — soft-delete with grace period, cancellation, and irreversible
  PII anonymisation.
- `cleanup_pending_deletions` Celery Beat task for scheduled account purges.
- Full REST API: `UserViewSet` with self-service (`/me`, `/update_me`, `/me/delete`,
  `/me/cancel-deletion`, `/me/preferences`, `/me/preferences/update`) and admin actions
  (`admin_create`, `/{id}/soft-delete`, `/{id}/cancel-deletion`, `/{id}/` hard delete).
- Multi-service Docker Compose stack: `redis`, `nginx`, `web`, `celery`, `celery-beat`.
- Embedding pipeline with `sentence-transformers/all-MiniLM-L6-v2` (baked into the worker
  image), job matching, real-time WebSocket channels, AI-assisted CV processing, and
  LangGraph-based recruiter/candidate AI workflows.
