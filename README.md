# SUSTAIN-ATS — Server

**SUSTAIN-ATS** is an enterprise-grade Applicant Tracking System (ATS) backend. It manages the full hiring lifecycle — from job posting and candidate matching through interviews, offers, and post-hire onboarding — with AI-assisted matching and real-time communication built in.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture](#2-architecture)
3. [Technology Stack](#3-technology-stack)
4. [Project Structure](#4-project-structure)
5. [Applications](#5-applications)
6. [Authentication](#6-authentication)
7. [AI & Matching](#7-ai--matching)
8. [Real-time Features](#8-real-time-features)
9. [Background Tasks](#9-background-tasks)
10. [API Reference](#10-api-reference)
11. [Environment Variables](#11-environment-variables)
12. [Running the Project](#12-running-the-project)
13. [Development Workflow](#13-development-workflow)
14. [Management Commands](#14-management-commands)
15. [Docker & Infrastructure](#15-docker--infrastructure)
16. [Current State & Known Issues](#16-current-state--known-issues)

---

## 1. Project Overview

SUSTAIN-ATS provides a REST + WebSocket API consumed by a separate frontend client. The system supports two primary user roles:

- **Candidates** — create profiles, apply for jobs, track application progress, attend interviews, and complete onboarding
- **Recruiters** — post jobs, manage pipelines, score candidates, schedule interviews, and access analytics

Staff/admin users have additional oversight capabilities across the full platform.

All business logic lives in per-app `services.py` files. Views are thin — they validate input, call a service, and return a response. This pattern keeps views testable and the codebase consistent.

---

## 2. Architecture

```
Client (React / Mobile)
        │
        │  Bearer <supabase_access_token>
        ▼
┌──────────────────────────────┐
│  Django 6 + DRF (ASGI)       │  ← Daphne in production
│  config.asgi:application     │  ← runserver in development
│                              │
│  REST API   /api/v1/...      │
│  WebSocket  ws/chat/...      │
│             ws/notifications/ │
└──────┬───────────────────────┘
       │
       ├── Supabase Postgres (pgvector)   ← primary DB
       ├── Redis                          ← broker / cache / channel layer
       ├── Celery Worker                  ← async tasks (AI, email, push)
       └── Celery Beat                    ← periodic tasks (analytics, reminders)
```

**Authentication flow:**

1. Client authenticates directly against Supabase Auth (GoTrue)
2. Supabase returns a signed JWT (`aud=authenticated`, `sub=<supabase_user_id>`)
3. Client attaches the JWT as `Authorization: Bearer <token>` on every request
4. Django's custom `SupabaseJWTAuthentication` verifies the JWT using `SUPABASE_JWT_SECRET` (HS256)
5. On first verified request, Django auto-syncs the Supabase user into the local `Account` model
6. All subsequent ORM queries run against Supabase Postgres over SSL

Django never issues its own tokens. Supabase is the single source of truth for authentication.

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Language | Python 3.13 |
| Web framework | Django 6.0.2 |
| REST API | Django REST Framework 3.16 |
| ASGI server | Daphne (via Django Channels) |
| WebSockets | Django Channels 4.3 + channels-redis |
| Database | Supabase Postgres (pgvector enabled) |
| ORM | Django ORM (psycopg2) |
| Auth | Supabase Auth + PyJWT (HS256) |
| Cache | Django-Redis |
| Message broker | Redis 7 |
| Task queue | Celery 5.6 |
| Periodic tasks | Celery Beat |
| AI / Embeddings | LangChain, LangGraph, sentence-transformers, Google Generative AI |
| Vector search | pgvector (HNSW indexes) |
| API docs | drf-spectacular (Swagger UI + ReDoc) |
| Package manager | uv |
| Containerisation | Docker + Docker Compose |

---

## 4. Project Structure

```
server/
├── config/
│   ├── settings.py              # All settings (single file, env-driven)
│   ├── urls.py                  # Root URL configuration
│   ├── asgi.py                  # ASGI application + WebSocket routing
│   ├── wsgi.py
│   ├── celery.py                # Celery application instance
│   └── celery_beat_schedule.py  # All periodic task schedules
│
├── core/
│   └── management/
│       └── commands/
│           ├── start.py              # Docker entrypoint command (web | worker | beat)
│           ├── create_superadmin.py  # Idempotent superadmin upsert
│           ├── wait_for_db.py        # DB probe — retries before crashing
│           └── runserver.py          # Overrides Django runserver to wait for DB first
│
├── apps/
│   ├── users/         # Auth, Account model, Supabase JWT, soft-delete
│   ├── candidates/    # Candidate profiles, skills, experience, verification
│   ├── recruiters/    # Recruiter profiles, companies, hiring teams
│   ├── jobs/          # Job postings, pipeline stages
│   ├── applications/  # Application pipeline, status transitions
│   ├── interviews/    # Interview processes, live + written assessments
│   ├── matching/      # AI match scoring, embeddings, LLM review
│   ├── onboarding/    # Post-hire onboarding processes and tasks
│   ├── analytics/     # Reporting, dashboards, snapshots, board reports
│   ├── notifications/ # In-app inbox, push, email, WebSocket delivery
│   ├── chats/         # Candidate ↔ recruiter messaging (WebSocket)
│   ├── admins/        # Admin panel API, user management, email tools
│   ├── assistant/     # AI assistant — knowledge base, sessions, escalation
│   └── home/          # Dashboard summary stats endpoint
│
├── Dockerfile
├── docker-compose.yaml           # Production orchestration
├── docker-compose.override.yaml  # Development overrides (live reload)
├── pyproject.toml
├── uv.lock
└── env.example
```

Each app follows a consistent internal layout:

```
apps/<app>/
├── models.py       # Django ORM models
├── serializers.py  # DRF serializers
├── views.py        # Thin API views
├── services.py     # All business logic
├── urls.py         # App URL patterns
├── tasks.py        # Celery async tasks
├── admin.py        # Django admin registration
└── API.md          # Endpoint documentation for this app
```

---

## 5. Applications

### users
Core auth layer. Provides the custom `Account` model (extends `AbstractBaseUser`), Supabase JWT authentication backend, registration/login/logout views that proxy to Supabase, and soft-delete with a 30-day grace period before anonymisation.

### candidates
Candidate profile management. Covers the full profile: personal info, skills, work experience, education, projects, certifications, languages, and video introductions. Includes a verification subsystem — staff can verify candidate credentials; candidates can request rechecks.

### recruiters
Recruiter and company management. Recruiters belong to companies and can form hiring teams for specific jobs. Includes the `me/` shortcut for the authenticated recruiter's own profile.

### jobs
Job posting CRUD with `publish/` and `unpublish/` lifecycle actions. Each job has a configurable pipeline of stages. Supports recommended candidates (AI-powered) and job-level match score retrieval.

### applications
Application lifecycle management. Candidates apply to jobs and move through pipeline stages. Key actions: `advance/` (move to next stage, returns 202 for async background checks), `decide/` (accept/reject at final stage), `withdraw/` (candidate withdraws). Integrates with the matching and interview systems.

### interviews
Two interview types:
- **Live interviews** — slot selection, rescheduling, scoring by interviewers
- **Written assessments** — AI-generated questions, candidate submission, AI grading

Interviewers have their own profiles with a `me/` shortcut.

### matching
AI-driven candidate-job fit scoring. Generates embeddings for both candidates and jobs using sentence-transformers, stores them in pgvector (HNSW index), and computes similarity scores. Top matches are optionally reviewed by an LLM for deeper qualitative assessment. Supports manual trigger and background recomputation of stale matches.

### onboarding
Post-offer onboarding workflows. Each hired candidate gets an onboarding process composed of tasks. Tasks can be completed or blocked (with a reason). Full CRUD for processes and tasks.

### analytics
Comprehensive reporting layer with over 20 endpoints:
- Admin stats and dashboards
- System health snapshots (5-minute interval)
- Platform usage history (daily snapshots)
- Application funnel analytics
- Hiring metrics with monthly snapshots
- Workforce and diversity snapshots (weekly)
- Financial impact tracking with period CRUD
- Recruiter performance (monthly snapshots)
- Board report generation (async PDF/data generation)

### notifications
Multi-channel notification system:
- In-app inbox with `mark-read/` and `clear-read/`
- Email delivery via SendGrid
- Push notifications via web push subscriptions
- Real-time delivery over WebSocket (`ws/notifications/`)
- Notification templates with `broadcast/` for bulk sends
- Per-user notification preferences

### chats
Real-time messaging between candidates and recruiters. Rooms are created per candidate-recruiter pair. Messages are persisted in Postgres and delivered live over WebSocket (`ws/chat/<room_id>/`). REST endpoints for room listing, message history, and sending.

### admins
Staff-only management API:
- Full user lifecycle (activate, deactivate, ban, verify, role assignment, password reset, impersonation)
- Email template management and bulk email sending with delivery logs
- Admin-side chat (staff can message any user)
- Notes on users with pin/unpin
- System configuration key-value store
- Job moderation and application oversight

### assistant
Role-aware AI assistant for the SUSTAIN platform. Open to all users (unauthenticated visitors get a restricted context; authenticated users get live role-scoped data injected into the prompt).

Key components:
- **`KnowledgeDocument`** — admin uploads a Markdown file to Supabase storage; the assistant loads it via LangChain's `UnstructuredMarkdownLoader`. Until an admin uploads a document, a comprehensive embedded fallback (`FALLBACK_KNOWLEDGE`) serves as the context.
- **`AssistantSession`** — persisted per-session record tracking message count, user type, and whether escalation was triggered.
- **`EscalationTicket`** — auto-created when the LLM signals it cannot answer (`[ESCALATE]`); triggers a HIGH-priority `admin_message` notification to all admin/super_admin users.

Endpoints: `POST /api/v1/assistant/chat/` (open), plus admin-only `knowledge/`, `escalations/`, `sessions/` viewsets.

### home
Single `GET /api/v1/home/stats/` endpoint returning a combined dashboard payload with counts and summaries across jobs, applications, candidates, and recruiters — tailored to the authenticated user's role.

---

## 6. Authentication

Authentication is handled entirely by **Supabase Auth**. Django does not issue or store tokens.

**Custom authentication class:** `apps/users/authentication.py` — `SupabaseJWTAuthentication`

- Validates the `Authorization: Bearer <token>` header
- Verifies the JWT signature using `SUPABASE_JWT_SECRET` (HS256)
- Checks `aud == "authenticated"`
- Looks up or creates the local `Account` record keyed on `sub` (Supabase user UUID)
- Returns `(account, token_payload)` to DRF

**Endpoints that proxy to Supabase:**

| Method | URL | Action |
|--------|-----|--------|
| POST | `/api/v1/accounts/register/` | `supabase.auth.sign_up()` |
| POST | `/api/v1/accounts/login/` | `supabase.auth.sign_in_with_password()` |
| POST | `/api/v1/accounts/logout/` | `supabase.auth.sign_out()` |
| POST | `/api/v1/accounts/refresh/` | `supabase.auth.refresh_session()` |

---

## 7. AI & Matching

The matching pipeline runs in three stages:

1. **Embedding generation** — `sentence-transformers` (`all-MiniLM-L6-v2` by default) encodes candidate profiles and job descriptions into dense vectors stored in pgvector columns.

2. **Vector similarity search** — HNSW index on the pgvector column gives approximate nearest-neighbour results for initial ranking.

3. **LLM review** — Top-N matches are optionally passed to an LLM (configurable via `LLM_MODEL` env var) through LangChain/LangGraph for a qualitative explanation and refined score.

Relevant env vars:

```
EMBEDDING_MODEL=all-MiniLM-L6-v2
RERANKER_MODEL=cross-encoder/ms-marco-MiniLM-L-6-v2
LLM_MODEL=gpt-4o-mini
GOOGLE_API_KEY=...
OPENAI_API_KEY=...
ANTHROPIC_API_KEY=...
```

**pgvector setup** (run once in Supabase SQL editor):

```sql
CREATE EXTENSION IF NOT EXISTS vector;
```

---

## 8. Real-time Features

Django Channels handles WebSocket connections. Redis is the channel layer backend (db 2).

| WebSocket URL | Description |
|---|---|
| `ws://<host>/ws/notifications/` | Personal notification stream |
| `ws://<host>/ws/chat/<room_id>/` | Chat room messages |

**Notification WebSocket message shape:**

```json
{
  "type": "notification",
  "id": "uuid",
  "title": "string",
  "body": "string",
  "created_at": "ISO8601"
}
```

**Chat WebSocket message shape (send):**

```json
{ "type": "message", "body": "Hello!" }
```

**Chat WebSocket message shape (receive):**

```json
{
  "type": "message",
  "id": "uuid",
  "sender_id": "uuid",
  "body": "Hello!",
  "sent_at": "ISO8601"
}
```

---

## 9. Background Tasks

All async and periodic tasks run via Celery. Redis db 0 is the broker, db 1 is the result backend.

### Async tasks (triggered by API actions)

| Task | Trigger |
|---|---|
| `matching.compute_job_match` | New application submitted |
| `matching.generate_candidate_embedding` | Candidate profile updated |
| `matching.generate_job_embedding` | Job posted/updated |
| `matching.run_llm_review_for_top_matches` | Triggered manually via API |
| `interviews.generate_interview_questions` | Written assessment created |
| `interviews.grade_written_assessment` | Candidate submits answers |
| `interviews.review_candidate_video` | Video uploaded |
| `candidates.run_background_check` | Application advances to background check stage |
| `notifications.send_notification` | Any notification event |
| `notifications.deliver_notification_email` | Email notification triggered |
| `notifications.deliver_push_notification` | Push notification triggered |
| `admins.deliver_admin_email` | Admin sends single email |
| `admins.deliver_bulk_email` | Admin bulk email send |
| `onboarding.initiate_onboarding` | Offer accepted |
| `analytics.generate_board_report` | Board report generation requested |
| `users.cleanup_pending_deletions` | Scheduled — daily |

### Periodic tasks (Celery Beat schedule)

| Schedule | Task |
|---|---|
| Every hour (`:00`) | System health snapshot |
| Daily at 00:00 | Platform stats snapshot |
| Daily at 01:00 | Analytics daily snapshot |
| Daily at 03:30 | Cleanup pending account deletions |
| Every 15 minutes | Schedule upcoming interview reminders |
| Every 60 minutes | Recompute stale match scores |
| 1st of month 02:00 | Monthly hiring metrics |
| 1st of month 03:00 | Monthly recruiter performance |
| Monday 04:00 | Weekly workforce snapshot |

---

## 10. API Reference

All endpoints are prefixed with `/api/v1/`. Full interactive documentation is available at runtime:

- **Swagger UI:** `http://localhost:8000/api/v1/docs/`
- **ReDoc:** `http://localhost:8000/api/v1/redoc/`
- **OpenAPI schema:** `http://localhost:8000/api/v1/schema/`

Per-app markdown documentation lives in each app's `API.md`:

| App | File |
|---|---|
| Users / Auth | `apps/users/API.md` |
| Candidates | `apps/candidates/API.md` |
| Recruiters | `apps/recruiters/API.md` |
| Jobs | `apps/jobs/API.md` |
| Applications | `apps/applications/API.md` |
| Interviews | `apps/interviews/API.md` |
| Matching | `apps/matching/API.md` |
| Onboarding | `apps/onboarding/API.md` |
| Analytics | `apps/analytics/API.md` |
| Notifications | `apps/notifications/API.md` |
| Chats | `apps/chats/API.md` |
| Admins | `apps/admins/API.md` |
| Assistant | `apps/assistant/urls.py` (inline route docs) |
| Home | `apps/home/API.md` |

**Health check:** `GET /api/v1/health/` — returns `{"status": "ok"}`, no auth required.

**Django admin panel:** `http://localhost:8000/api/v1/admin/`

---

## 11. Environment Variables

Copy `env.example` to `.env` and fill in all values. Never commit `.env`.

```bash
cp env.example .env
```

| Variable | Description |
|---|---|
| `DJANGO_SECRET_KEY` | Django secret key (long random string) |
| `DEBUG` | `True` for development, `False` for production |
| `ALLOWED_HOSTS` | Comma-separated list of allowed hostnames |
| `CORS_ALLOWED_ORIGINS` | Comma-separated list of allowed frontend origins |
| `DB_NAME` | Postgres database name (usually `postgres`) |
| `DB_USER` | Supabase pooler user (e.g. `postgres.your-project-ref`) |
| `DB_PASSWORD` | Supabase database password |
| `DB_HOST` | Supabase transaction pooler host |
| `DB_PORT` | Supabase pooler port (usually `6543`) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-side only) |
| `SUPABASE_JWT_SECRET` | JWT signing secret (from Supabase dashboard → Settings → API) |
| `REDIS_URL` | Base Redis URL — all Redis consumers derive from this |
| `CELERY_BROKER_URL` | Defaults to `$REDIS_URL/0` |
| `CELERY_RESULT_BACKEND` | Defaults to `$REDIS_URL/1` |
| `EMAIL_HOST_PASSWORD` | SendGrid API key |
| `DEFAULT_FROM_EMAIL` | Sender email address |
| `ANTHROPIC_API_KEY` | Anthropic API key (optional LLM backend) |
| `OPENAI_API_KEY` | OpenAI API key (default LLM backend) |
| `GOOGLE_API_KEY` | Google Generative AI key (optional LLM backend) |
| `EMBEDDING_MODEL` | Sentence-transformers model name |
| `RERANKER_MODEL` | Cross-encoder reranker model name |
| `LLM_MODEL` | LLM model identifier — format `provider:model`, e.g. `google_genai:gemini-2.5-flash` |
| `ADMIN_EMAIL` | Superadmin email address (used by `create_superadmin` management command) |
| `ADMIN_PASSWORD` | Superadmin password for Django `/admin/` login |
| `ADMIN_FIRSTNAME` | Superadmin first name (defaults to `"Admin"` if unset) |
| `ADMIN_LASTNAME` | Superadmin last name |

In Docker Compose, `REDIS_URL` is injected as `redis://redis:6379` automatically (overriding whatever is in `.env`).

---

## 12. Running the Project

### Prerequisites

- Docker Desktop (with WSL2 backend on Windows)
- A Supabase project with pgvector enabled
- `.env` file populated from `env.example`

### Production mode

```bash
docker compose build
docker compose up -d
docker compose logs -f
```

Services started:

| Service | Description | Port |
|---|---|---|
| `redis` | Redis 7 (broker + cache + channel layer) | 6379 |
| `web` | Django/Daphne ASGI server | 8000 |
| `celery` | Celery worker (concurrency 4) | — |
| `celery-beat` | Celery Beat periodic scheduler | — |

### First-time setup

The `create_superadmin` command runs automatically on every container startup when `SKIP_STARTUP_COMMANDS` is `false` (the default for local Docker Compose). It is idempotent — it skips silently if the account is already correctly configured.

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FIRSTNAME`, and `ADMIN_LASTNAME` in your `.env` file before starting the stack. The superadmin is then created on first boot and accessible at `/admin/`.

To trigger it manually at any time:

```bash
docker compose exec web python manage.py create_superadmin
```

> **Note — Supabase JWT vs Django admin authentication**: The `ADMIN_EMAIL` account is created with a usable Django password and `is_staff=True`, `is_superuser=True`. It authenticates against Django's own session-based auth backend (`ModelBackend`) — completely separate from the Supabase JWT flow used by application users. Use `/admin/` (not the application login page) to access the Django admin panel.

### Stopping

```bash
docker compose down          # stop containers, keep volumes
docker compose down -v       # stop containers AND delete all volumes
```

---

## 13. Development Workflow

A `docker-compose.override.yaml` provides a live-reload development environment. It is automatically merged by Docker Compose — no extra flags needed.

```bash
docker compose up -d
```

**What the override does:**

- Bind-mounts the local source directory into `/app` inside the container — any file saved in VS Code is immediately visible to the running container
- An anonymous volume shadows `/app/.venv` so the container's installed packages are preserved and not overwritten by the host
- Switches the `web` service from Daphne to Django's built-in `runserver`, which auto-reloads on every `.py` file save
- Sets `DEBUG=True`

**Restarting workers after code changes:**

Celery workers do not auto-reload. Restart them manually:

```bash
docker compose restart celery
docker compose restart celery-beat
```

**Running in production mode locally** (skip the override):

```bash
docker compose -f docker-compose.yaml up -d
```

**Viewing logs:**

```bash
docker compose logs -f           # all services
docker compose logs -f web       # web only
docker compose logs -f celery    # worker only
```

**Running management commands:**

```bash
docker compose exec web python manage.py <command>
```

**Running tests:**

```bash
docker compose exec web pytest
```

---

## 14. Management Commands

Custom management commands live in `core/management/commands/`:

### `start` — Docker container entrypoint

```bash
python manage.py start web      # wait_for_db → migrate → create_superadmin → collectstatic → daphne
python manage.py start worker   # preload_models → celery worker (+ health server :8000)
python manage.py start beat     # celery beat (+ health server :8000)
```

Used as the Docker `ENTRYPOINT`. Controlled by the `SKIP_STARTUP_COMMANDS` env var:

| Value | Behaviour |
|---|---|
| `false` (default) | Runs migrate → create_superadmin → collectstatic on every startup. Good for local Docker Compose dev. |
| `true` | Skips all startup commands. Set this in Cloud Run production — the CI pipeline runs dedicated Cloud Run Jobs for migrate and create_superadmin before the service starts, eliminating cold-start latency and rolling-deployment race conditions. |

### `create_superadmin` — Superadmin upsert

```bash
python manage.py create_superadmin
```

Creates the Django admin superuser from env vars. Fully idempotent — safe to re-run.

**Behaviour:**
- If no account with `ADMIN_EMAIL` exists → creates it with `is_staff=True`, `is_superuser=True`, `role=super_admin`, and a usable password.
- If the account exists but is misconfigured (missing staff/superuser flags, unusable password, wrong role) → **repairs it in-place**. This handles the case where the email was auto-created by `SupabaseJWTAuthentication` (with an unusable password) before `create_superadmin` ran.
- If the account already exists and is correctly configured → skips with a warning.

Required env vars: `ADMIN_EMAIL`, `ADMIN_PASSWORD`
Optional env vars: `ADMIN_FIRSTNAME` (default `"Admin"`), `ADMIN_LASTNAME`

> **Authentication note**: The superadmin account uses Django's own session-based `ModelBackend`. Log in at `/admin/`, **not** the application's Supabase login page.

### `wait_for_db` — Database probe

```bash
python manage.py wait_for_db
```

Attempts to connect to the configured database, retrying up to 15 times at 3-second intervals. Exits with code 1 if all attempts fail. Called automatically by `start` before any other step.

### `runserver` (override)

```bash
python manage.py runserver 0.0.0.0:8000
```

Overrides Django's built-in `runserver` to call `wait_for_db` first. Safe to use in development — the server will not start until the database is reachable.

---

## 15. Docker & Infrastructure

### Dockerfile

Multi-stage build:

1. **Builder stage** (`python:3.13-slim`) — installs `build-essential` and `libpq-dev`, copies `uv`, installs all Python dependencies into `.venv`
2. **Runtime stage** (`python:3.13-slim`) — copies only the built artefacts, installs only `libpq5` and `curl` at runtime, runs as non-root `django` user (uid 1001)

Key design decisions:

- `uv` is used for fast, deterministic dependency installation (from `uv.lock`)
- The venv is on `PATH` via `ENV PATH="/app/.venv/bin:$PATH"` so `python` and all CLI tools (daphne, celery) resolve correctly without activating the venv
- `os.execvp()` is used in `start.py` to replace the management command process with daphne/celery, giving the server process PID 1 behaviour inside the container
- All runtime-writable directories (`/app/logs`, `/app/staticfiles`) are pre-created with `django` ownership before `USER django`

### docker-compose.yaml

| Service | Image | Notes |
|---|---|---|
| `redis` | `redis:7-alpine` | Persists data via `redis_data` named volume; AOF enabled |
| `web` | Built from Dockerfile | Depends on `redis` (healthy); exposes port 8000 |
| `celery` | Built from Dockerfile | Depends on `redis` (healthy) |
| `celery-beat` | Built from Dockerfile | Depends on `redis` (healthy) |

All app services receive `REDIS_URL: redis://redis:6379` via the `environment` key, overriding whatever is in `.env`. This ensures all Redis consumers use the correct in-network hostname.

Named volumes: `redis_data`, `media_data`, `logs_data`

### Healthcheck

```
GET /api/v1/health/  →  {"status": "ok"}
```

Configured on both the `web` container (docker-compose) and the Dockerfile `HEALTHCHECK` instruction. Interval: 30s, timeout: 10s, start period: 60s, retries: 3.

---

## 16. Current State & Known Issues

### What is working (as of March 2026)

- Full Docker Compose stack starts cleanly: Redis, web (Daphne), Celery worker, Celery Beat
- Database connectivity with retry logic (`wait_for_db`)
- Supabase JWT authentication
- All migrations applied (14 apps, including `apps.assistant`)
- Static file collection on startup (WhiteNoise)
- Development live-reload via `docker-compose.override.yaml`
- All 14 apps wired up with URL routing
- Celery task registry fully loaded (33 tasks registered)
- WebSocket routing configured (chat + notifications)
- API documentation auto-generated at `/api/v1/docs/`
- AI assistant (`apps/assistant`) — knowledge service, role-aware prompts, escalation tickets, session tracking
- `create_superadmin` command — idempotent upsert, repairs misconfigured accounts
- CI/CD pipeline — dedicated Cloud Run Jobs for migrate and create_superadmin; `SKIP_STARTUP_COMMANDS=true` on the web service eliminates cold-start latency

### Known issues / things to verify

- **pgvector extension** — must be enabled manually in Supabase before running migrations that create vector columns: `CREATE EXTENSION IF NOT EXISTS vector;`
- **AI assistant LLM connectivity** — `AssistantService` calls `generativelanguage.googleapis.com`. If the deployment environment cannot reach this host (Docker without outbound internet, firewall rules), all chat requests will fail. Verify outbound connectivity from the environment where Django runs before deploying.
- **AI assistant knowledge document** — until an admin uploads a `.md` file via Django admin or `POST /api/v1/assistant/knowledge/` and activates it, the assistant uses the embedded `FALLBACK_KNOWLEDGE`. Upload a refined document as soon as the platform is stable.
- **Celery Beat schedule conflicts** — `analytics.take_platform_stats_snapshot` (00:00) and `generate_daily_snapshot` (01:00) may overlap in purpose. Review and consolidate if they duplicate work.
- **AI task implementations** — matching/interview AI tasks (`generate_interview_questions`, `grade_written_assessment`, `review_candidate_video`, `run_llm_review_for_top_matches`) are wired up but their LangChain/LangGraph implementations should be reviewed end-to-end against the chosen model provider.
- **Email backend** — SendGrid integration in `admins.tasks` should be tested against a real SendGrid API key before production use.
- **Push notifications** — web push subscription and delivery tasks are modelled but the VAPID key setup is not documented. Requires `py-vapid` or equivalent configuration.
- **`k8s-guide.yaml`** — a Kubernetes deployment guide exists in the root directory but has not been validated against the current Docker/compose setup.
- **Tests** — `pytest` + `pytest-django` are installed and `factory-boy` is available for fixtures, but test coverage has not been audited.

### Where development stopped

The platform is deployed and operationally running. Remaining engineering tasks:

1. Upload and activate an initial knowledge document for the AI assistant via Django admin
2. End-to-end testing of the AI matching pipeline (embeddings → vector search → LLM review)
3. Frontend integration testing against the REST and WebSocket APIs
4. Supabase Row Level Security (RLS) policy review













$ docker compose down && docker compose build && docker compose up -d && docker compose logs -f


$ docker compose build web && docker compose up -d


$ docker compose exec web python manage.py seed

$ docker compose exec web python manage.py makemigrations

docker compose --env-file .env up -d --force-recreate

<!-- Good, now I want you to review each of the apps in the server/apps folder starting with the user app then taking it one by, one. Optimize the codes in this apps for production, best performance, speed, and computationals savings with good security. Let us start with the users app. I would prompt you on the next app. -->