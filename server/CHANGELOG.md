# SUSTAIN-ATS Server — Changelog

All notable changes to the server are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versions follow [Semantic Versioning](https://semver.org/).

---

## [2.6.7] — 2026-03-25

### Fixed — `create_superadmin` sets wrong Supabase password

#### `core/management/commands/create_superadmin.py`
- **Creation path**: replaced `Account.objects.create_superuser()` with a direct `Account(...)` construction that sets `is_verified=True` and `_pending_plain_password` before `save()`. Without this, the post_save signal had no plaintext password to forward and generated a random one in Supabase — making it impossible to sign in with the `.env` credentials.
- **All paths**: added `_sync_supabase_password()` which calls `admin.update_user_by_id` to explicitly set the correct password in Supabase after every run (create, repair, or "already configured"). This is idempotent and fixes accounts that were previously created with the wrong Supabase password.
- **Repair path**: also sets `is_verified=True` so the account uses the confirmed admin auth path in Supabase.

---

## [2.6.6] — 2026-03-25

### Fixed — Django admin CSRF 403 on Cloud Run

#### `config/settings.py`
- Added `SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")`.
  Cloud Run terminates HTTPS at the load balancer and forwards requests to the
  container as plain HTTP. Without this setting Django computed the current
  origin as `http://…`, while the browser's `Referer` header contained
  `https://…`, causing every admin login POST to fail with a CSRF 403.

---

## [2.6.5] — 2026-03-25

### Fixed — Interview pipeline alignment & automation

#### `apps/interviews/serializers.py`
- **`InterviewProcessSerializer`** — enriched with candidate/job context fields that the frontend expects but were missing from the raw serializer output:
  - `candidate_name`, `candidate_email`, `candidate_avatar` (from `application.candidate`)
  - `job_title`, `job_id`, `company_name` (from `application.job`)
  - `stage` (proxied from `application.stage`)
  - `application_id` (UUID alias for `application`)
  - `live_interview` — singular convenience field (most-recently-created `LiveInterview`); `live_interviews` (plural) kept for backward compat
  - `questions` — alias for `question_bank` (frontend-expected name); `question_bank` kept for backward compat
- **`WrittenAssessmentSerializer`** — added frontend-expected aliases: `process_id` (for `process`), `due_date` (for `deadline`), `score` (for `ai_score`).
- **`LiveInterviewSerializer`** — added `process_id` (for `process`) and `notes` (for `human_notes`).

#### `apps/interviews/views.py`
- **`InterviewProcessViewSet.queryset`** — added `select_related('application__candidate', 'application__job')` and deep prefetches for `written_assessment__answers`, `live_interviews__panelists`, `live_interviews__availability_slots` to prevent N+1 queries introduced by the serializer enrichment.
- **`AIChatView`** — passes `api_key` to `init_chat_model` consistently with the pattern established in `apps/assistant/services.py`.

#### `apps/interviews/services.py`
- **`InterviewService.initiate_process`** — auto-creates a `WrittenAssessment` (7-day deadline) alongside the `InterviewProcess` so candidates can start the assessment immediately when they reach the ASSESSMENT stage.

#### `apps/applications/services.py`
- **`ApplicationService._do_advance`** — automatically calls `InterviewService.initiate_process` when an application advances to the `ASSESSMENT` stage, wiring the pipeline together end-to-end.

#### `apps/applications/views.py`
- **`ApplicationVideoViewSet.create`** — queues the `review_candidate_video` Celery task after saving a video submission; previously the AI review task was defined but never triggered.

### Changed — `apps/assistant/prompts.py`
- System prompt refined for novice users: clarified that the assistant is not a technical/expert system, avoids technical terms and route paths, and guides users in plain language.

---

## [2.6.3] — 2026-03-25

### Added — `apps/assistant`: multi-source knowledge ingestion (PDF, DOCX, Google Drive)

#### `apps/assistant/models.py`
- **`KnowledgeDocument.source_type`** — new `CharField` with choices `url` (default) and `gdrive`.
  - `url`: fetches content from any direct URL; format auto-detected from extension (`.md` → Markdown, `.pdf` → PDF, `.docx` → DOCX).
  - `gdrive`: loads documents from a Google Drive folder or single document via `GoogleDriveLoader`.

#### `apps/assistant/knowledge.py`
- Multi-source ingestion pipeline — `ingest_document` now calls `_fetch_content(doc)`.
- `_fetch_url_content(url)` — replaces `_fetch_markdown`; auto-detects `.pdf` (pypdf), `.docx` (docx2txt), or plain text/Markdown.
- `_fetch_gdrive_content(url)` — new; uses `langchain_google_community.GoogleDriveLoader` with a service account key (`GOOGLE_SERVICE_ACCOUNT_FILE` or `GOOGLE_APPLICATION_CREDENTIALS` env var). Supports `/folders/<ID>`, `/document/d/<ID>`, and `/file/d/<ID>` URL patterns.
- `fallback_k0.md` path resolved relative to `__file__` — fixes `FileNotFoundError` when Django's working directory differs from the module directory.

#### `apps/assistant/views.py`
- `POST /api/v1/assistant/knowledge/upload-file/` — new admin action. Accepts a multipart file upload (PDF, DOCX, Markdown), uploads to the Supabase `knowledge-docs` bucket via the service-role client, and returns the public URL.

#### `apps/assistant/serializers.py`
- `source_type` added to `KnowledgeDocumentSerializer` and `KnowledgeDocumentUploadSerializer`.

#### `apps/assistant/admin.py`
- `list_display` / `list_filter` updated to surface `source_type` and `embed_status`.

#### Migrations
- `0002` — creates `AssistantMessage`, `KnowledgeChunk` (pgvector 384-dim), and new fields on existing models.
- `0003` — adds `source_type` to `KnowledgeDocument`.

### Fixed — `apps/assistant`
- `services.py`: `GOOGLE_API_KEY` passed explicitly via `api_key` alias to `init_chat_model`.
- `views.py`: removed stale `OPENAI_API_KEY` check from assistant availability guard.
- `knowledge.py`: `EMBEDDING_DIM` corrected from 1536 → 384 (all-MiniLM-L6-v2); OpenAI embedder removed, sentence-transformers only.
- `admin.py`: removed stale `cached_content` from `readonly_fields`.

---

## [2.6.2] — 2026-03-25

### Fixed

#### `apps/users/authentication.py`
- **Expired token no longer blocks AllowAny endpoints** — `_decode_token()` now returns `None` on `jwt.ExpiredSignatureError` instead of raising `AuthenticationFailed`. Raising caused DRF to return 401 *before* the view ran, preventing users with a stale cookie from reaching `/login/` or `/refresh/` at all.
- **`authenticate()` None guard** — added `if payload is None: return None` check so an expired token returns unauthenticated rather than crashing with `_get_or_create_user(None)`.

#### `core/management/commands/wait_for_db.py`
- **os.environ patch on fallback** — when `wait_for_db` falls back to the pooler it now also updates `os.environ["DB_HOST/PORT/USER"]`. Previously only `settings.DATABASES` was patched in-process; since `start.py` hands off to Daphne/Celery via `os.execvp()` (a full process replacement), the patched settings were discarded and the new process still connected to the unreachable IPv6 direct host.
- Writes `/tmp/db_override.env` as a secondary mechanism for shell-script entrypoints.

#### `scripts/start.sh`
- Sources `/tmp/db_override.env` (if present) after `wait_for_db` completes, ensuring the pooler coordinates are inherited before Daphne/Celery start — covers shell-based entrypoints in addition to the Django `start` management command.

#### `apps/assistant/services.py`
- Removed accidental debug `print(f"API_KEY: {api_key}")` statement that would have logged the Google API key to stdout.
- Changed `getattr(settings, "GOOGLE_API_KEY")` to `getattr(settings, "GOOGLE_API_KEY", None)` to avoid `AttributeError` when the key is absent.

---

## [2.6.1] — 2026-03-24

### Fixed — `create_superadmin`: upsert instead of silent skip

**Problem**: The command used `if Account.objects.filter(email=email).exists(): return`, which silently aborted if the email was already in Django's database — even if that account had an unusable password and `is_staff=False`.

Two real-world triggers:
1. The admin email had previously authenticated through the application's Supabase JWT flow. `SupabaseJWTAuthentication._get_or_create_user()` auto-created the Account row with `set_unusable_password()` and `is_staff=False`. The command then found the email and skipped, leaving an account that cannot log into `/admin/`.
2. A prior run of the command failed partway through (e.g. missing env vars). A re-run with correct vars still skipped because the email already existed in the DB.

**Fix**: Before skipping, the command now verifies whether the existing account is *fully and correctly configured* (`is_staff=True`, `is_superuser=True`, usable password, `role=super_admin`). If any attribute is missing or wrong, it repairs the account in-place (upsert). Only a fully-configured superadmin triggers the skip path.

#### `core/management/commands/create_superadmin.py`

- Replaced blind email-exists check with a `needs_repair` evaluation
- On repair: sets `is_staff`, `is_superuser`, `role`, `first_name`, `last_name`, calls `set_password()`, saves with explicit `update_fields`
- On skip: logs "already exists and is correctly configured" (previously just "already exists")

#### `.github/workflows/deploy.yml`

- Confirmed `SKIP_STARTUP_COMMANDS=true` in the main Cloud Run service deploy (step 8). Migrate and create_superadmin are handled by dedicated Cloud Run Jobs in steps 6–7; re-running them on every container cold-start would add latency and risk race conditions during rolling deployments.

---

## [2.6.0] — 2026-03-24

### Added — `apps/assistant`: AI Assistant intelligence layer

Introduces a dedicated `apps/assistant` Django app to replace the ad-hoc `AssistantChatView` that lived in `apps/chats`. The assistant is now a first-class service with persistent sessions, knowledge management, and escalation handling.

#### Models (`apps/assistant/models.py`)

- **`KnowledgeDocument`** — admin-uploaded Markdown files stored in Supabase storage. One document is active at a time. Includes `cached_content` (populated on first load), `version`, `notes`, and a FK to the uploading admin.
- **`AssistantSession`** — persisted conversation sessions keyed by `session_id`. Tracks `user_type` (visitor/candidate/recruiter/admin), `message_count`, `escalated` flag, and `knowledge_version`.
- **`EscalationTicket`** — created automatically when the LLM signals it cannot answer (`[ESCALATE]`). Carries `reason`, `status` (open/in_review/resolved/closed), `original_question`, `context_snapshot` (JSON), `user_email`, `assigned_to`, `resolution_notes`, and `resolved_at`.

#### Knowledge service (`apps/assistant/knowledge.py`)

- `KnowledgeService.load_context()` — loading priority: module-level in-memory cache → active DB document (fetched from Supabase URL via `UnstructuredMarkdownLoader` or plain `requests`) → `FALLBACK_KNOWLEDGE` constant.
- `FALLBACK_KNOWLEDGE` — comprehensive embedded Markdown (~200 lines) covering all roles, the Supabase JWT auth flow, candidate workflow (8 pipeline stages), recruiter/admin workflows, notification system, real-time chat, AI features, navigation map, and troubleshooting table. Serves as the bootstrap context until an admin uploads a refined document.
- `KnowledgeService.activate(doc_id)` — atomically deactivates the previous active document, activates the selected one, and invalidates the module cache.
- `KnowledgeService.invalidate_cache()` / `get_version()` — cache management helpers.
- Truncates loaded content to `MAX_CONTEXT_CHARS = 14 000` characters before injection into the system prompt.

#### System prompt (`apps/assistant/prompts.py`)

- `build_system_prompt(*, user, knowledge_context, live_context)` — constructs the full system prompt from:
  - Core identity and behaviour rules (no-fabrication policy, intent clarification, scope restriction, format rules)
  - `PLATFORM KNOWLEDGE DOCUMENT` block (injected knowledge context)
  - Role-specific block via `_build_role_block(user)`:
    - **Visitor** — strict auth boundary; will not answer personal data questions; directs to sign in
    - **Candidate** — can discuss profile, match score, applications; defers deep account actions to dashboard
    - **Recruiter** — can see pipeline summary; must not reveal individual candidate personal data beyond provided context
    - **Admin / Super Admin** — platform-wide context; elevated access
    - **Interviewer / Board** — knowledge-doc guidance only; no live context
  - Escalation protocol: if the assistant cannot answer it must respond with the exact token `[ESCALATE]` followed by a summary

#### Assistant service (`apps/assistant/services.py`)

- `AssistantService.reply(*, message, session_id, user)` — main orchestrator:
  1. Load knowledge via `KnowledgeService`
  2. Fetch live DB context (role-scoped read-only queries)
  3. Build system prompt
  4. Invoke LLM via LangChain `init_chat_model()` (model from `LLM_MODEL` env var, default `google_genai:gemini-2.5-flash`)
  5. Detect `[ESCALATE]` in response; if present, create `EscalationTicket` and notify all admin/super_admin users via `NotificationService` (HIGH priority)
  6. Upsert `AssistantSession` and increment `message_count`
  7. Return `{reply, escalated, session_id}`
- `_candidate_context` — profile summary + last 5 applications with stage/status
- `_recruiter_context` — active job count + pipeline stage counts scoped to their jobs
- `_admin_context` — platform totals: active users, active jobs, total applications, full stage breakdown

#### Views (`apps/assistant/views.py`)

- **`AssistantChatView`** (`AllowAny`) — `POST /api/v1/assistant/chat/`. Validates input, guards on missing `GOOGLE_API_KEY`, delegates to `AssistantService`. Returns `{message, escalated}`.
- **`KnowledgeDocumentViewSet`** (`IsAdminUser`) — full CRUD + `activate/` action + `active/` list action.
- **`EscalationTicketViewSet`** (`IsAdminUser`) — GET + PATCH only (no manual creation). `PATCH` auto-sets `resolved_at` when status changes to `resolved`. `open/` action lists all open/in-review tickets.
- **`AssistantSessionViewSet`** (`IsAdminUser`) — read-only analytics.

#### Wiring

- `config/settings.py` — `"apps.assistant"` added to `LOCAL_APPS`
- `config/urls.py` — `path(f'{API_V1}assistant/', include('apps.assistant.urls', namespace='assistant'))`
- `apps/assistant/urls.py` — `app_name = "assistant"` set; router registers `knowledge/`, `escalations/`, `sessions/`; `chat/` is a standalone `APIView` path
- `apps/assistant/migrations/0001_initial.py` — migration applied

#### Migration from `apps/chats`

- Entire `AssistantChatView` class (including `_build_system_prompt` and `_fetch_context` helpers) removed from `apps/chats/views.py`
- `AssistantChatView` import and `path('assistant/', ...)` route removed from `apps/chats/urls.py`
- `apps/chats` now handles only `ChatRoom` / chat message functionality

#### Frontend proxy update

- `client/app/api/chat/route.ts` — upstream URL updated from `/api/v1/chat/assistant/` to `/api/v1/assistant/chat/` to match the new endpoint

---

## [2.5.0] — 2026-03-24

### Changed — AI Assistant: Intent Clarification & Auth-Boundary Enforcement

#### `apps/chats/views.py` — `AssistantChatView`

##### Added
- **`GOOGLE_API_KEY` guard**: if the key is absent from settings the view
  returns a clean `error_response` immediately, preventing a cryptic LangChain
  error from reaching the client.
- **Intent-clarification instruction** in system prompt: if a user's question is
  ambiguous the assistant now asks one focused clarifying question instead of
  guessing intent.
- **Scope instruction**: assistant declines questions unrelated to SUSTAIN,
  STEM careers, the ATS platform, or general HR guidance.
- **No-fabrication policy**: explicit instruction not to invent specific data,
  names, or statistics; if uncertain, say so.

##### Changed
- `_build_system_prompt` now includes explicit **auth boundary rules** for the
  visitor context: if an unauthenticated user asks about personal data
  (application status, profile, match scores, saved jobs) the assistant instructs
  them to sign in and directs them to the dashboard — it never attempts to answer.
- Candidate system prompt extended: directs the user to their dashboard for
  deep account actions (editing profile, uploading documents) rather than
  attempting those via chat.
- Recruiter / staff system prompt extended: reinforces that individual candidate
  personal details outside the provided context must not be revealed.
- `name` (first name or email) is now injected into authenticated prompts for
  personalisation.
- `from django.conf import settings` import moved to method-level inside `post`
  to avoid circular import risk during test collection.

---

## [2.4.0] — 2026-03-24

### Removed — Nginx; Added — WhiteNoise Static File Serving

Nginx was removed from the entire workflow. It is incompatible with Google
Cloud Run's managed networking model:
- Cloud Run's ingress layer already handles TLS termination, HTTP/2, and
  WebSocket upgrades — nginx would add a redundant latency hop.
- Cloud Run has no shared volumes between replicas, making nginx's
  `/static/` volume-serving pattern impossible.
- The previous `collectstatic` Cloud Run Job wrote files to an ephemeral job
  container that was immediately destroyed — static files were never present
  in the web service replicas, breaking Django Admin, DRF Browsable API, and
  drf-spectacular Swagger UI CSS/JS in production.

WhiteNoise replaces all roles nginx played in the stack.

---

#### `pyproject.toml`

##### Added
- `whitenoise>=6.12.0` — production static-file server for ASGI/WSGI apps.
  Serves pre-compressed, cache-busted files directly from the Daphne process
  with zero additional infrastructure.

---

#### `config/settings.py`

##### Changed — `MIDDLEWARE`
- Added `whitenoise.middleware.WhiteNoiseMiddleware` immediately after
  `django.middleware.security.SecurityMiddleware`. This position ensures
  WhiteNoise intercepts `/static/` requests before any ORM or auth middleware
  runs, keeping static-file latency as low as possible.

##### Changed — `STORAGES`
- Replaced bare `STATIC_ROOT` config with explicit `STORAGES` dict:
  - `"staticfiles"` backend set to
    `whitenoise.storage.CompressedManifestStaticFilesStorage`.
  - This backend adds content-hash suffixes to filenames (cache-busting,
    enables `Cache-Control: immutable`), pre-compresses `.gz` variants at
    `collectstatic` time (replaces nginx `gzip_static`), and rewrites
    references inside CSS/JS automatically.

##### Added — Security header settings (replaces nginx `add_header` directives)
- `SECURE_CONTENT_TYPE_NOSNIFF = True` — `X-Content-Type-Options: nosniff`.
- `SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'` — `Referrer-Policy`.
- `X_FRAME_OPTIONS = 'DENY'` — enforced by `XFrameOptionsMiddleware` (already
  in `MIDDLEWARE`).
- `SECURE_HSTS_SECONDS = 31536000` — 1-year HSTS (overridable via env var;
  `SecurityMiddleware` ignores it unless the connection is HTTPS, so it is
  safe to set unconditionally).
- `SECURE_HSTS_INCLUDE_SUBDOMAINS` and `SECURE_HSTS_PRELOAD` — env-var
  controlled; defaults `True` / `False` respectively.

---

#### `Dockerfile`

##### Added — `collectstatic` during image build
- `RUN DJANGO_SECRET_KEY=build-time-placeholder python manage.py collectstatic --noinput`
  runs as the `django` user after all source is copied and the venv is ready.
- Static files are baked into every image layer, so every Cloud Run replica
  starts with the full static tree — no shared volume or separate job needed.
- A dummy `SECRET_KEY` is safe here: `collectstatic` does not touch the
  database, sign cookies, or make authenticated requests.

---

#### `.github/workflows/deploy.yml`

##### Removed — Step 7: Collect static files (Cloud Run Job)
- The `collectstatic-job-*` Cloud Run Job step has been deleted. Its output
  was written to an ephemeral container that was destroyed immediately,
  making the step a no-op in production. Static files are now in the image.

##### Changed — Step numbering
- Steps renumbered 7→7 (superadmin), 9→8 (web deploy), 10→9 (worker),
  11→10 (beat), 12→11 (URLs) to reflect the removed step.

##### Changed — Step 8 comment (Deploy to Cloud Run)
- Updated `SKIP_STARTUP_COMMANDS` comment to reflect that `collectstatic`
  is now a build-time operation, not a startup-time one.

---

#### `docker-compose.yaml`

##### Changed
- Header comment updated: nginx removed from service list; added explanation
  that WhiteNoise serves static files and Cloud Run ingress handles routing.
- Port comment on the `web` service updated for clarity.

---

#### `docker-compose.override.yaml`

##### Changed
- Removed stale "via nginx" access note from the dev-access comment block.
  The single dev entry point is `http://localhost:8000/`.

---

#### `nginx/nginx.conf` — **Deleted**

The entire `nginx/` directory has been removed from the repository.
All configuration it provided is now handled by:
- WhiteNoise (static files, gzip, cache-control)
- Django `SecurityMiddleware` (security headers)
- Cloud Run managed ingress (TLS, WebSocket, load balancing)

---

## [2.3.0] — 2026-03-24

### Features & Bug Fixes — ApplicationVideo Migration, LLM Pipeline Hardening, WebSocket Auth Fix

---

#### `apps/applications/models.py`

##### Added — `ApplicationVideo`
- New model `ApplicationVideo` replacing `CandidateVideo`. Videos are now
  scoped to a specific application rather than a candidate's profile, enabling
  proper stage-gated submission enforcement.
- Fields: `application` (FK → `Application`), `video_type` (`intro` / `assessment`),
  `video_url`, `duration_sec`, `transcript`, `ai_score`, `ai_feedback` (JSON),
  `reviewed`, `created_at`, `updated_at`.
- Class-level constant `ALLOWED_STAGES = {'video_intro', 'assessment'}` — used
  by the viewset to enforce stage-gate rules at the API layer.
- Stale docstring reference to `CandidateVideo` removed.

---

#### `apps/applications/serializers.py`

##### Added — `ApplicationVideoSerializer`
- `ModelSerializer` for `ApplicationVideo`.
- `read_only_fields`: `id`, `application`, `transcript`, `ai_score`,
  `ai_feedback`, `reviewed`, `created_at`, `updated_at` — clients may only
  supply `video_type`, `video_url`, and `duration_sec` on create.

---

#### `apps/applications/views.py`

##### Added — `ApplicationVideoViewSet`
- List and create video submissions for a specific application.
- **Stage-gate**: `create()` rejects submissions if
  `application.stage not in ApplicationVideo.ALLOWED_STAGES` with
  `HTTP 400` and a descriptive message.
- **Ownership guard**: raises `HTTP 403` if the authenticated user does not
  own the application.
- Accepts `multipart/form-data` and `application/json` via
  `MultiPartParser` + `FormParser`.
- Read-only HTTP methods only (`GET`, `POST`); no `PUT`/`PATCH`/`DELETE`.

---

#### `apps/applications/urls.py`

##### Added — nested video routes (manual, no `drf-nested-routers`)
- `GET  /applications/<uuid:application_pk>/videos/`       → list
- `POST /applications/<uuid:application_pk>/videos/`       → create
- `GET  /applications/<uuid:application_pk>/videos/<pk>/`  → retrieve

---

#### `apps/candidates/models.py`

##### Removed — `CandidateVideo`
- Model deleted. All video submissions are now handled via `ApplicationVideo`
  in the `applications` domain.

##### Database migrations
- `apps/candidates/migrations/0005_delete_candidatevideo.py` — auto-generated;
  removes the `candidates_candidatevideo` table.
- `apps/applications/migrations/0003_applicationvideo.py` — auto-generated;
  creates the `applications_applicationvideo` table.

---

#### `apps/candidates/admin.py`

##### Removed — `CandidateVideoAdmin`
- `CandidateVideo` import and `CandidateVideoAdmin` class deleted. No
  replacement needed; video review will be surfaced in the `applications` admin.

---

#### `apps/candidates/urls.py`

##### Removed — `CandidateVideoViewSet` route
- `router.register(r'videos', CandidateVideoViewSet, basename='candidate-video')`
  removed. `CandidateVideoViewSet` import removed.

---

#### `apps/candidates/serializers.py`

##### Removed — `CandidateVideoSerializer`
- Serializer deleted alongside the model it described.

---

#### `apps/interviews/tasks.py`

##### Changed — `review_candidate_video`
- Updated to use `ApplicationVideo` (imported from `apps.applications.models`)
  instead of the deleted `CandidateVideo`.
- `select_related` chain updated: `application__candidate` (was `candidate`).

---

#### `apps/candidates/services.py`

##### Added — `InsufficientProfileDataError`
- New `ValueError` subclass used as a sentinel when `generate_professional_bio`
  is called on a profile with too little data to produce a meaningful summary.
  Views catch this specifically to return `HTTP 400` (not `HTTP 500`).

##### Changed — `generate_professional_bio`
- **GOOGLE_API_KEY propagation fix**: explicitly writes
  `os.environ['GOOGLE_API_KEY'] = settings.GOOGLE_API_KEY` when the key is
  present in Django settings but absent from the worker environment. Celery
  workers may start before `load_dotenv()` runs, causing the key to be missing
  from `os.environ` even when configured.
- **`google_api_key=` kwarg**: passed explicitly to `init_chat_model(...)` so
  the key is available even if the env-var guard above is bypassed (e.g. in
  forked subprocesses).
- **Lowered identity threshold**: `email` is now sufficient as a fallback
  identifier; the function no longer raises on name-only profiles.
- **Profile substance check**: raises `InsufficientProfileDataError` when the
  profile has no headline, skills, experience, education, or certifications —
  giving the user an actionable 400 message instead of a nonsensical generated bio.

---

#### `apps/candidates/views.py`

##### Changed — bio generation endpoints
- Both `CandidateProfileViewSet.generate_bio` action and `GenerateBioView.post`
  now import and catch `InsufficientProfileDataError` → `HTTP 400` with the
  exception message surfaced directly to the client.
- Previously caught only `ValueError` generically, masking the error type and
  always returning `HTTP 500`.

---

#### `apps/candidates/tasks.py`

##### Changed — `_extract_cv_with_llm` and `_build_harmonized_cv_html`
- Same `GOOGLE_API_KEY` env-var guard and `google_api_key=` kwarg fix applied
  as in `services.py` — ensures LLM calls inside Celery workers succeed
  regardless of when `load_dotenv()` was called.

##### Added — `_notify_cv_failure(user_id, reason)`
- Helper that fires two notifications when CV processing fails:
  1. `cv_processing_failed` in-app notification to the candidate (priority=`high`).
  2. `system_notice` notification to all `recruiter`-role users via
     `NotificationService.send_to_role`.
- Called on both empty-extraction and exception failure paths so failures are
  never silent.

##### Changed — `_cv_progress`
- Now returns `bool` (`True` = delivered, `False` = channel layer unavailable).
- Logs a `WARNING` when `get_channel_layer()` returns `None` (e.g. `CHANNEL_LAYERS`
  not configured or Redis unreachable) rather than raising.

##### Added — success notification
- After CV processing completes successfully, sends a `cv_processing_complete`
  in-app notification to the candidate so they know their profile has been updated.

---

#### `apps/candidates/consumers.py`

##### Changed — `CVProcessingConsumer._authenticate`
- `ACCESS_TOKEN_COOKIE` name is now read from `settings` with
  `getattr(settings, 'ACCESS_TOKEN_COOKIE', 'access_token')` — stays in sync
  with the setting without hardcoding.
- Added detailed failure-path logging: distinguishes "no token found",
  "auth returned None", and "unexpected exception" with separate log messages
  and guidance for the dev-HTTP case.

---

#### `config/settings.py`

##### Fixed — `COOKIE_SECURE` and `COOKIE_SAMESITE` defaults (WebSocket auth)
- **Breaking change for production** — defaults changed from
  `COOKIE_SECURE=True` / `COOKIE_SAMESITE=None` to
  `COOKIE_SECURE=False` / `COOKIE_SAMESITE=Lax`.
- Root cause: cookies set with `SameSite=None; Secure` are not transmitted
  by browsers over plain HTTP (`ws://localhost`). This caused the
  `CVProcessingConsumer` to close every WebSocket connection with code `4001`
  (auth failed — no cookie) in local development, producing the
  "Progress tracking disconnected" message on every CV upload.
- **Production deployments must now explicitly set** `COOKIE_SECURE=True` and
  `COOKIE_SAMESITE=None` in their `.env` file.

---

## [2.2.1] — 2026-03-24

### Security — `session_exp` Cookie for Proactive Token Refresh

#### `apps/users/views.py`

##### Added — `SESSION_EXP_COOKIE`
- New module-level constant `SESSION_EXP_COOKIE = "session_exp"`.
  Name must stay in sync with the matching constant in the frontend `api-client.ts`.

##### Changed — `_set_auth_cookies`
- Now writes a third cookie `session_exp` alongside the two JWT cookies.
  `session_exp` is a **non-httpOnly** Unix timestamp (seconds since epoch)
  representing the access-token expiry. It carries no token material — only the
  expiry instant — so making it readable by JavaScript is safe.
- The frontend reads `session_exp` to pre-emptively call `/auth/refresh/` when
  fewer than 5 minutes remain, eliminating the `401 → refresh → retry` cycle
  visible to the user. See [client `api-client.ts` proactive interceptor].
- Cookie attributes: `httponly=False`, `secure` mirrors `COOKIE_SECURE` (i.e.
  `True` in production, `False` in local dev), `samesite=Lax`, `max_age=ACCESS_TTL`.

##### Changed — `_clear_auth_cookies`
- Now also deletes `session_exp` alongside `access_token` and `refresh_token`
  on logout/token invalidation, so the frontend proactive-refresh interceptor
  stops triggering immediately after the user signs out.

---

## [2.2.0] — 2026-03-24

### Security — Backend-for-Frontend (BFF) Authentication Architecture

Tokens are now confined exclusively to server-managed httpOnly cookies and are
never exposed to client-side JavaScript. This eliminates the primary XSS token
theft vector and aligns the auth flow with contemporary BFF security practices.

#### `apps/users/views.py`

##### Changed — `LoginView`
- **Breaking (browser clients)**: `access_token` and `refresh_token` are no longer
  returned in the JSON response body. The response now contains only
  `{token_type, expires_in, user}`. Tokens travel exclusively via httpOnly, Secure,
  SameSite cookies so they are inaccessible to JavaScript running in the browser.
- Postman / API clients: tokens are now also only available via the cookie set on
  the response (Postman's cookie jar handles this automatically).

##### Changed — `TokenRefreshView`
- **Breaking**: The `refresh_token` request body field is no longer accepted.
  Token source is now the `refresh_token` httpOnly cookie exclusively. Providing a
  token in the body was a BFF anti-pattern that allowed JS to supply its own refresh
  token, defeating the cookie-only model.
- Response body changed from `{access_token, refresh_token, …}` to
  `{token_type, expires_in}` — no tokens in the body.
- Error response now returns `401 Unauthorized` (was `400 Bad Request`) when no
  refresh cookie is present, matching standard session-expiry semantics.

##### Changed — `PasswordResetConfirmView`
- Response body changed from `{access_token, refresh_token, token_type, …}` to
  `{detail, user}`. Tokens written to httpOnly cookies only.

##### Fixed — `_try_silent_refresh`
- `pyjwt.decode(options={"verify_signature": False}, algorithms=["HS256"])` —
  PyJWT validates the `alg` header even in no-verify mode, so RS256/ES256 Supabase
  tokens (the default) raised `InvalidAlgorithmError` during silent refresh. Fixed
  by passing `algorithms=["HS256", "RS256", "ES256"]`.

#### WebSocket Consumers — all consumers

##### Changed — token resolution priority (all consumers)
- **Cookie-first BFF model**: httpOnly `access_token` cookie is now tried first;
  `?token=<jwt>` query parameter is the non-browser fallback only.
- Previously query-param was tried first. This was insecure because tokens in the
  URL appear in server access logs, proxy logs, and browser history.
- Affected: `notifications`, `candidates` (CV processing), `chats`.

##### Added — `analytics/consumers.py`
- `AnalyticsDashboardConsumer._authenticate()` previously only accepted
  `?token=` query param with no cookie support. Added cookie-first auth following
  the same pattern as the other consumers. `?token=` remains as the non-browser
  fallback.

##### Added — `interviews/consumers.py`
- `LiveInterviewConsumer` previously accepted **all connections without any
  authentication**, allowing unauthenticated users to join any interview room.
- Added `_authenticate()` with cookie-first / `?token=` fallback pattern.
- Connections are rejected with close code `4001` when no valid JWT is supplied.
- Role guard: only `candidate`, `interviewer`, `recruiter`, `admin`, and
  `super_admin` roles are permitted; all others are rejected.

#### Authentication Backend — `apps/users/authentication.py`

No changes required. The existing implementation already provides:
- RS256 JWT verification via JWKS (`PyJWKClient`) — public keys fetched from
  `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`, cached in memory, auto-rotated
  on unknown `kid`.
- HS256 fallback for older Supabase projects (`SUPABASE_JWT_SECRET`).
- `exp`, `aud`, and `iat` claim verification enforced.
- Per-request user cache to avoid repeated DB hits within a single request cycle.

---

## [2.1.1] — 2026-03-24

### Deployment Hotfixes & Infrastructure

#### Docker / Build

##### Fixed
- **Python 3.13** — upgraded `Dockerfile` and `Dockerfile.worker` from `python:3.11-slim` to
  `python:3.13-slim`. Django 6.0.3 (pinned in `uv.lock`) requires Python ≥ 3.12; the 3.11 base
  caused `No module named 'django'` on every container start.
- **uv managed-Python venv dangling symlinks** — added `ENV UV_PYTHON_PREFERENCE=only-system` to
  both builder stages. Without this flag uv downloads its own CPython to
  `~/.local/share/uv/python/cpython-3.13.x-…/` and symlinks the venv to that path. The path
  does not exist in the runtime stage, making every `python` invocation fail.
  `only-system` forces uv to use `/usr/local/bin/python3.13` from the base image, which exists in
  both stages.
- **`/app/logs` and `/app/staticfiles` owned by root** — `RUN mkdir -p …` in the runtime stage
  runs as root after the `COPY --chown=django:django` layer, because these directories are not
  present in the builder image and therefore not included in the COPY. Added
  `chown -R django:django` after mkdir so the `django` process (uid 1001) can write to them.
- **`/tmp/huggingface/hub` permission denied** (Dockerfile.worker) — same root-ownership issue
  for the HuggingFace model cache directory. Fixed with explicit `chown`.

#### docker-compose

##### Fixed
- **`PermissionError: /app/logs/ats.log`** in all local containers — the `.:/app` bind-mount in
  `docker-compose.override.yaml` overwrites the entire `/app` tree with the Windows host
  filesystem (not owned by uid 1001). Added anonymous volumes `- /app/logs` and
  `- /app/staticfiles` that shadow the bind-mount with Docker-managed directories that respect
  the image's ownership.
- **Local DNS failures (`Temporary failure in name resolution: refined-katydid-36420.upstash.io`)**
  — containers in `docker compose up` tried to reach Upstash over the network; added
  `REDIS_URL: "redis://redis:6379"` override for `web`, `celery`, and `celery-beat` in
  `docker-compose.override.yaml` so all services use the local `redis` container in dev.

#### Settings / Redis

##### Fixed
- **`ResponseError: Only 0th database is supported! Selected DB: 2`** (login 500) — Upstash
  supports only database 0. Default fallback URLs had `/1` (Celery results), `/2` (cache/DRF
  throttling), and `/3` (Django Channels) db suffixes. All defaults changed to `/0`.
- **Celery SSL warning** (`Secure redis scheme specified (rediss) with no ssl options`) — added
  `CELERY_BROKER_USE_SSL` and `CELERY_REDIS_BACKEND_USE_SSL` with `ssl_cert_reqs=CERT_NONE`
  when the respective URLs start with `rediss://`.

#### Celery Beat

##### Fixed
- **Beat restart loop** — the default celerybeat schedule file path (`celerybeat-schedule`) is
  relative to the working directory (`/app`). In dev, `/app` is a bind-mounted Windows filesystem
  not writable by the `django` user (uid 1001). Added `--schedule /tmp/celerybeat-schedule` to
  the beat command in `start.py`; `/tmp` is always writable.

#### Cloud Run Health Check

##### Fixed
- **Worker health check timeout** — `_start_health_server()` was called after
  `call_command('preload_models')`, which takes 30–90 s on a cold start. Cloud Run times out
  waiting for port 8000 before model loading finishes and kills the revision. Moved
  `_start_health_server()` to before the preload call so Cloud Run health checks pass immediately.

#### Database Migrations

##### Added
- `apps/users/migrations/0002_account_users_pending_deletion_idx.py` — composite DB index on
  `(is_pending_deletion, deletion_scheduled_at)` added to the `Account` model. The daily
  `cleanup_pending_deletions` Celery task filters both columns together; without this index
  Postgres performs a full table scan on every run.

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
