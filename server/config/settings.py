# =============================================================================
# SUPABASE + DJANGO INTEGRATION
# =============================================================================
#
# Architecture:
# ┌─────────────┐     sign_up / sign_in      ┌─────────────────┐
# │   Client    │ ─────────────────────────► │  Supabase Auth  │
# │  (React /   │ ◄───────────────────────── │  (GoTrue)       │
# │   Mobile)   │   access_token + refresh   └────────┬────────┘
# └──────┬──────┘                                     │ JWT signed
#        │ Bearer <access_token>                       │ with SUPABASE_JWT_SECRET (HS256)
#        │                                             │ aud = "authenticated"
#        ▼                                             │ sub = supabase_user_id (UUID)
# ┌─────────────────┐  PyJWT verifies token   ◄────────┘
# │  Django DRF     │  ─── syncs user into Account model ───►  Supabase Postgres
# │  (our backend)  │  ─── all ORM queries ─────────────────►  (pgvector enabled)
# └─────────────────┘
#
# Token flow:
#   POST /api/v1/auth/login/   → calls supabase.auth.sign_in_with_password()
#                                returns { access_token, refresh_token, user }
#   POST /api/v1/auth/refresh/ → calls supabase.auth.refresh_session()
#   POST /api/v1/auth/logout/  → calls supabase.auth.sign_out()
#   POST /api/v1/auth/register/ → calls supabase.auth.sign_up()
#
# Django never generates its own tokens. Supabase is the single source of truth
# for authentication. Django only verifies and acts on Supabase-issued JWTs.
#
# pgvector:
#   Supabase Postgres ships with pgvector pre-installed.
#   Run: CREATE EXTENSION IF NOT EXISTS vector; (once, in Supabase SQL editor)
#   Then Django migrations create the HNSW indexes as normal.


# =============================================================================
# server/config/settings/base.py  (Supabase edition)
# =============================================================================
"""
Replace the previous settings.py with this one.
Remove: rest_framework_simplejwt from INSTALLED_APPS and THIRD_PARTY_APPS.
"""

import os
from pathlib import Path
from dotenv import load_dotenv
from config.celery_beat_schedule import BEAT_SCHEDULE

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent
LOG_DIR = BASE_DIR / "logs"
LOG_DIR.mkdir(exist_ok=True)
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY")
# os.getenv always returns a string; "False" is truthy, so we must parse it explicitly.
DEBUG = os.getenv("DEBUG", "False").lower() in ("true", "1", "yes")
ALLOWED_HOSTS = os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "corsheaders",
    "django_filters",
    "channels",
    "drf_spectacular",
]

LOCAL_APPS = [
    "apps.users",
    "apps.candidates",
    "apps.recruiters",
    "apps.jobs",
    "apps.applications",
    "apps.matching",
    "apps.interviews",
    "apps.onboarding",
    "apps.chats",
    "apps.analytics",
    "apps.admins",
    "apps.notifications",
    "apps.home",
    "apps.assistant",
]

INSTALLED_APPS = ["core"] + DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    # WhiteNoise must come immediately after SecurityMiddleware so it can serve
    # compressed, cache-busted static files without touching the Django ORM.
    # On Cloud Run (no nginx), WhiteNoise is the sole static-file transport.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "core.middleware.RequestLoggingMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        # Only add the project-level templates dir when it actually exists on
        # the filesystem.  If it is absent (e.g. in a Docker image built from
        # an empty directory) the overlayfs returns ENODEV instead of ENOENT,
        # which Django's filesystem loader does not catch, causing an OSError
        # for every admin page.  APP_DIRS=True handles all built-in admin
        # templates via the app-directories loader when DIRS is empty.
        "DIRS": [d for d in [BASE_DIR / "templates"] if d.is_dir()],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------
AUTH_USER_MODEL = 'users.Account'

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# ---------------------------------------------------------------------------
# Internationalization
# ---------------------------------------------------------------------------
LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# ---------------------------------------------------------------------------
# Static & Media
# ---------------------------------------------------------------------------
# ── Static files (WhiteNoise — no nginx required) ────────────────────────────
#
# WhiteNoise serves static files directly from the Daphne/Uvicorn process.
# CompressedManifestStaticFilesStorage adds:
#   • Content-hash cache-busting suffixes  (e.g. app.abc123.js)
#   • Pre-compressed .gz / .br variants    (replaces nginx gzip_static)
#   • Immutable Cache-Control headers      (replaces nginx `expires 30d`)
#
# Static files are baked into the Docker image during `docker build`
# (see the RUN collectstatic step in Dockerfile) so every Cloud Run replica
# has them without a separate collectstatic job or shared volume.
STATIC_URL  = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

# CompressedManifestStaticFilesStorage is the production-grade backend.
# It pre-compresses files at collectstatic time so WhiteNoise serves the
# .gz variant without runtime CPU cost and rewrites URLs with content hashes
# so browsers can cache them indefinitely.
STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
    },
    "staticfiles": {
        "BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage",
    },
}

MEDIA_URL  = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

# ── Security headers (replaces nginx add_header directives) ──────────────────
#
# Django's SecurityMiddleware (already in MIDDLEWARE) enforces these.
# Set here rather than in nginx so the headers are present on Cloud Run
# where no nginx layer exists.

# Equivalent to nginx: add_header X-Content-Type-Options "nosniff"
SECURE_CONTENT_TYPE_NOSNIFF = True

# Equivalent to nginx: add_header Referrer-Policy "strict-origin-when-cross-origin"
SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'

# X-Frame-Options DENY — set by XFrameOptionsMiddleware (already in MIDDLEWARE).
X_FRAME_OPTIONS = 'DENY'

# HSTS — only meaningful over HTTPS (Cloud Run production).
# Tells browsers to enforce HTTPS for 1 year on this origin.
# Disabled in local dev (SecurityMiddleware ignores it when DEBUG=True or
# when not over HTTPS, so it is safe to set unconditionally here).
SECURE_HSTS_SECONDS           = int(os.getenv("SECURE_HSTS_SECONDS", "31536000"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = os.getenv("SECURE_HSTS_INCLUDE_SUBDOMAINS", "True").lower() in ("true", "1")
SECURE_HSTS_PRELOAD           = os.getenv("SECURE_HSTS_PRELOAD", "False").lower() in ("true", "1")

# Cloud Run terminates HTTPS and forwards requests to the container as HTTP.
# Without this, Django sees scheme=http and the CSRF referer check fails because
# the browser sends Referer: https://... — the scheme mismatch causes a 403.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'


# ---------------------------------------------------------------------------
# Database — Supabase Postgres
# ---------------------------------------------------------------------------
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("DB_NAME"),
        "USER": os.getenv("DB_USER"),
        "PASSWORD": os.getenv("DB_PASSWORD"),
        "HOST": os.getenv("DB_HOST"),
        "PORT": os.getenv("DB_PORT"),
        "CONN_MAX_AGE": 60,  # reuse connections for 60s — reduces DNS lookups per request
        "OPTIONS": {
            "sslmode": "require",  # Supabase requires SSL
        },
    }
}

# DATABASES = {
#     "default": dj_database_url.config(
#         default=os.getenv("CONNECTION_URL"),
#         conn_max_age=600,
#         ssl_require=True,
#     )
# }

# DATABASES = {
#     "default": {
#         "ENGINE": os.getenv("ENGINE", "django.db.backends.postgresql"),
#         "DATABASE": os.getenv("DATABASE", "postgres"),
#         "USER": os.getenv("USER", "postgres"),
#         "NAME": os.getenv("NAME", "postgres"),
#         "PASSWORD": os.getenv("SUPABASE_DB_PASSWORD"),
#         "HOST": os.getenv("HOST"),
#         "PORT": os.getenv("PORT", "5432"),
#         "OPTIONS": {
#             "sslmode": "require",
#         },
#     }
# }

# # Django 4.2+ — required for Supabase Postgres SSL connections
# DATABASES["default"]["OPTIONS"] = {
#     "sslmode": "require",
#     # If you're connecting directly (not via pooler), also add:
#     # "sslrootcert": str(BASE_DIR / "certs" / "supabase-ca.crt"),
# }

# ── Email Backend ─────────────────────────────────────────────────────────────
# Development:
EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
EMAIL_HOST       = 'smtp.sendgrid.net'        # or SES, Mailgun, etc.
EMAIL_PORT       = 587
EMAIL_USE_TLS    = True
EMAIL_HOST_USER  = 'apikey'
EMAIL_HOST_PASSWORD = os.getenv('EMAIL_HOST_PASSWORD', '')
DEFAULT_FROM_EMAIL  = os.getenv('DEFAULT_FROM_EMAIL', 'noreply@sustain.com')

# ── Web Push (VAPID) ──────────────────────────────────────────────────────────
# Generate with: python -c "from py_vapid import Vapid; v=Vapid(); v.generate_keys(); print(v.private_pem().decode())"
VAPID_PRIVATE_KEY = 'your-vapid-private-key'
VAPID_CLAIMS = {
    'sub': 'mailto:admin@yourplatform.com',
}

# ---------------------------------------------------------------------------
# Supabase configuration
# ---------------------------------------------------------------------------
# Get these from: Supabase Dashboard → Project Settings → API

SUPABASE_URL = os.getenv("SUPABASE_URL")                  # https://xxxx.supabase.co
SUPABASE_KEY = os.getenv("SUPABASE_KEY")
SUPABASE_SECRET = os.getenv("SUPABASE_SECRET")

SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY")        # public anon key (safe to expose)
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_SECRET")  # secret! never expose
SUPABASE_BUCKET = os.getenv('SUPABASE_BUCKET')

# Bucket for candidate CV uploads and document storage.
# Must match the bucket name created in the Supabase dashboard.
# Used by server/apps/candidates/services.py → CandidateDocumentService._bucket()
SUPABASE_DOCUMENTS_BUCKET = os.getenv('SUPABASE_DOCUMENTS_BUCKET', 'candidate-documents')
# JWT secret — from: Project Settings → API → JWT Settings → JWT Secret
# This is the shared secret used to verify Supabase-issued JWTs with PyJWT (HS256).
# NOTE: Supabase tokens use aud="authenticated" — we pass this during verification.
SUPABASE_JWT_SECRET = os.getenv("SUPABASE_JWT_PUBLIC_KEY")

# ---------------------------------------------------------------------------
# Frontend / Password Reset
# ---------------------------------------------------------------------------
# FRONTEND_URL: Base URL of the frontend application.
# PASSWORD_RESET_REDIRECT_URL: Where Supabase redirects the user after they
#   click the password reset link in their email.  Must be an allowed redirect
#   URL in: Supabase Dashboard → Authentication → URL Configuration → Redirect URLs
#
# The frontend should read the token from the URL and POST it to:
#   /api/v1/auth/password-reset/confirm/
#
# For implicit flow (default):  the URL will contain #access_token=...&type=recovery
# For PKCE flow:                 the URL will contain ?token_hash=...&type=recovery
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")
PASSWORD_RESET_REDIRECT_URL = os.getenv(
    "PASSWORD_RESET_REDIRECT_URL",
    f"{FRONTEND_URL}/reset-password",
)

# ---------------------------------------------------------------------------
# Django REST Framework — Custom Supabase JWT Authentication
# ---------------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        # Our custom authenticator verifies Supabase JWTs and returns a Django user
        "apps.users.authentication.SupabaseJWTAuthentication",
        # 'rest_framework.authentication.SessionAuthentication',
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_FILTER_BACKENDS": (
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ),
    "DEFAULT_PAGINATION_CLASS": "core.pagination.StandardPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "core.exceptions.custom_exception_handler",
    # Rate limiting — protect AI endpoints and general API
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "60/minute",
        "user": "300/minute",
        "ai_endpoints": "30/minute",   # applied explicitly on LLM-heavy views
    },
}

# ---------------------------------------------------------------------------
# Redis — Upstash (TLS, rediss://) in production; localhost fallback for dev
# ---------------------------------------------------------------------------
# Upstash REST API credentials per database
UPSTASH_REDIS_REST_URL    = os.getenv("UPSTASH_REDIS_REST_URL", "")    # cache + channels
UPSTASH_REDIS_REST_TOKEN  = os.getenv("UPSTASH_REDIS_REST_TOKEN", "")
UPSTASH_BROKER_REST_URL   = os.getenv("UPSTASH_BROKER_REST_URL", "")   # celery broker
UPSTASH_BROKER_REST_TOKEN = os.getenv("UPSTASH_BROKER_REST_TOKEN", "")
UPSTASH_BACKEND_REST_URL  = os.getenv("UPSTASH_BACKEND_REST_URL", "")  # celery result backend
UPSTASH_BACKEND_REST_TOKEN= os.getenv("UPSTASH_BACKEND_REST_TOKEN", "")

# TCP base URL — used to derive Celery, cache, and channel-layer URLs.
# Upstash does not support multiple databases; db suffixes (/0, /1 …) are
# accepted by the URL parser but all resolve to the single Upstash database.
_REDIS_BASE = os.getenv("REDIS_URL", "redis://localhost:6379")

# ---------------------------------------------------------------------------
# Celery
# ---------------------------------------------------------------------------
CELERY_BROKER_URL      = os.getenv("CELERY_BROKER_URL",     f"{_REDIS_BASE}/0")
CELERY_RESULT_BACKEND  = os.getenv("CELERY_RESULT_BACKEND", f"{_REDIS_BASE}/0")
CELERY_ACCEPT_CONTENT  = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TIMEZONE        = "UTC"
CELERY_TASK_TRACK_STARTED   = True
CELERY_TASK_TIME_LIMIT      = 300
CELERY_TASK_SOFT_TIME_LIMIT = 240

CELERY_BEAT_SCHEDULE = BEAT_SCHEDULE

# Upstash requires TLS (rediss://).  Kombu emits a warning when rediss:// is
# used without explicit SSL options.  ssl_cert_reqs=CERT_NONE keeps the
# connection encrypted while skipping certificate verification — acceptable
# for a managed service whose certs we trust implicitly.
# These settings are ignored when REDIS URLs use plain redis://.
import ssl as _ssl
if CELERY_BROKER_URL.startswith("rediss://"):
    CELERY_BROKER_USE_SSL = {"ssl_cert_reqs": _ssl.CERT_NONE}
if CELERY_RESULT_BACKEND.startswith("rediss://"):
    CELERY_REDIS_BACKEND_USE_SSL = {"ssl_cert_reqs": _ssl.CERT_NONE}

# ---------------------------------------------------------------------------
# Cache (Redis)
# ---------------------------------------------------------------------------
_CACHE_LOCATION = os.getenv("REDIS_CACHE_URL", f"{_REDIS_BASE}/0")
_CACHE_OPTIONS: dict = {"CLIENT_CLASS": "django_redis.client.DefaultClient"}
if _CACHE_LOCATION.startswith("rediss://"):
    _CACHE_OPTIONS["CONNECTION_POOL_KWARGS"] = {"ssl_cert_reqs": _ssl.CERT_NONE}

CACHES = {
    "default": {
        "BACKEND": "django_redis.cache.RedisCache",
        "LOCATION": _CACHE_LOCATION,
        "OPTIONS": _CACHE_OPTIONS,
        "TIMEOUT": 300,
    }
}

# ---------------------------------------------------------------------------
# Django Channels
# ---------------------------------------------------------------------------
_CHANNELS_URL = os.getenv("REDIS_CHANNELS_URL", f"{_REDIS_BASE}/0")
# channels_redis accepts a host dict so we can pass ssl options alongside the URL.
_CHANNELS_HOST: dict | str = (
    {"address": _CHANNELS_URL, "ssl": True, "ssl_cert_reqs": _ssl.CERT_NONE}
    if _CHANNELS_URL.startswith("rediss://")
    else _CHANNELS_URL
)

CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {
            "hosts": [_CHANNELS_HOST],
        },
    }
}

# ---------------------------------------------------------------------------
# CORS
# ---------------------------------------------------------------------------
# ── Cookie-based auth settings ────────────────────────────────────────────────
# These control the httpOnly cookies set by LoginView / RegisterView.

# SameSite=None is required when the frontend is on a different origin.
# SameSite=None MUST be paired with Secure=True — browsers reject it otherwise.
#
# Production (Cloud Run ↔ Vercel):  COOKIE_SECURE=True  COOKIE_SAMESITE=None
# Cookie security settings
# ──────────────────────────────────────────────────────────────────────────────
# Defaults are intentionally DEV-SAFE (HTTP localhost works out of the box).
# Production deployments MUST override both values in their .env:
#
#   COOKIE_SECURE=True        ← required for SameSite=None to take effect
#   COOKIE_SAMESITE=None      ← required for cross-site cookie delivery (BFF proxy / wss://)
#
# Why the defaults matter for WebSocket auth:
#   Browsers refuse to send SameSite=None cookies over plain HTTP (ws://).
#   With COOKIE_SECURE=False / SameSite=Lax, cookies are sent to localhost:8000
#   WebSocket upgrades, enabling WS auth during local development.
COOKIE_SECURE   = os.getenv("COOKIE_SECURE",   "False").lower() in ("true", "1", "yes")
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "Lax")    # "None" | "Lax" | "Strict"

# None   = cookie scoped to current domain only  (e.g. api.yourdomain.com)
# ".yourdomain.com" = shared across all subdomains (api + app + www)
COOKIE_DOMAIN   = os.getenv("COOKIE_DOMAIN", None) or None

# Cookie names — change only if you have a naming conflict
ACCESS_TOKEN_COOKIE  = "access_token"
REFRESH_TOKEN_COOKIE = "refresh_token"

# Lifetimes must match your Supabase project settings:
# Supabase Dashboard → Project Settings → Auth → JWT expiry
ACCESS_TOKEN_LIFETIME_SECONDS  = 3600           # 1 hour
REFRESH_TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 7  # 7 days


# ── CSRF — important when using cookies ──────────────────────────────────────
# Your API uses Supabase JWT auth (stateless), NOT Django session auth,
# so CSRF is not required for API endpoints. However, if you ever use
# SessionAuthentication alongside cookie auth, re-enable CSRF enforcement.
#
# For a pure JWT + cookie setup, the SameSite=Lax flag on the cookie
# provides equivalent CSRF protection for browser clients.
#
# If your frontend is on a different domain (SameSite=None), you MUST
# add CSRF protection — the simplest option is to require a custom header
# (e.g. X-Requested-With: XMLHttpRequest) which browsers won't send cross-site.

# ── CORS — must allow credentials for cookies to be sent ─────────────────────
# Add this alongside your existing CORS settings:
CORS_ALLOW_CREDENTIALS = True   # already set in your settings — confirm it's True

# Your CORS_ALLOWED_ORIGINS must list explicit origins (not "*") when
# CORS_ALLOW_CREDENTIALS = True. Wildcard + credentials is blocked by browsers.
# Example:
# CORS_ALLOWED_ORIGINS = [
#     "http://localhost:3000",     # local dev frontend
#     "https://app.yourdomain.com", # production frontend
# ]
cors_env = os.getenv("CORS_ALLOWED_ORIGINS", "")
CORS_ALLOWED_ORIGINS = [origin.strip() for origin in cors_env.split(",") if origin.strip()]

# Required by Django 4.0+ for cross-origin requests when CsrfViewMiddleware is active.
# Mirrors CORS_ALLOWED_ORIGINS so the two lists stay in sync automatically.
CSRF_TRUSTED_ORIGINS = CORS_ALLOWED_ORIGINS

# ── Django session & CSRF cookies — mirror JWT cookie settings ─────────────────
# These follow COOKIE_SECURE / COOKIE_SAMESITE so local dev and prod stay in sync
# without manual tweaks.
SESSION_COOKIE_SAMESITE = COOKIE_SAMESITE
SESSION_COOKIE_SECURE   = COOKIE_SECURE
CSRF_COOKIE_SAMESITE    = COOKIE_SAMESITE
CSRF_COOKIE_SECURE      = COOKIE_SECURE


# ---------------------------------------------------------------------------
# API Docs (drf-spectacular)
# ---------------------------------------------------------------------------
SPECTACULAR_SETTINGS = {
    'TITLE': 'Enterprise ATS API',
    'DESCRIPTION': 'Applicant Tracking System — full recruitment pipeline',
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
}


# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'verbose': {
            'format': '[{asctime}] {levelname} {name} {message}',
            'style': '{',
        },
        'simple': {
            'format': '{levelname} {message}',
            'style': '{',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'verbose',
        },
        'file': {
            'class': 'logging.handlers.RotatingFileHandler',
            'filename': BASE_DIR / 'logs/ats.log',
            'maxBytes': 1024 * 1024 * 10,  # 10 MB
            'backupCount': 5,
            'formatter': 'verbose',
            'encoding': 'utf-8',
            'delay': True,
        },
        'error_file': {
            "level": "ERROR",
            "class": "logging.handlers.RotatingFileHandler",
            "filename": LOG_DIR / "errors.log",
            "maxBytes": 1024 * 1024 * 5,
            "backupCount": 5,
            "formatter": "verbose",
            "encoding": "utf-8",
            "delay": True,
        },
    },
    'root': {
        'handlers': ['console', 'file'],
        'level': 'INFO',
    },
    'loggers': {
        'django': {'handlers': ['console', 'file'], 'level': 'INFO', 'propagate': True},
        'apps': {'handlers': ['console', 'file', 'error_file'], 'level': 'DEBUG', 'propagate': False},
        'celery': {'handlers': ['console', 'file'], 'level': 'INFO', 'propagate': False},
        'apps.analytics':    {'handlers': ['console'], 'level': 'INFO', 'propagate': False},
        'apps.admin_app':    {'handlers': ['console'], 'level': 'INFO', 'propagate': False},
        'apps.notifications':{'handlers': ['console'], 'level': 'INFO', 'propagate': False},  
    },

}

# ---------------------------------------------------------------------------
# AI / Embedding
# ---------------------------------------------------------------------------
EMBEDDING_MODEL =  os.getenv("EMBEDDING_MODEL", default='all-MiniLM-L6-v2')
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", default="")
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", default="")
GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY", default="")

# ATS-specific
ATS_MATCH_TOP_K = 500          # initial vector similarity recall (top-500 by pgvector cosine)
ATS_RERANK_TOP_K = 20          # after reranking
ATS_LLM_REVIEW_TOP_K = 10      # LLM justification pass
MATCH_STALE_HOURS = 24         # legacy — kept for reference, superseded by matches_computed_at
MATCH_COOLDOWN_MINUTES = 30    # don't recompute until embedding is at least this old
EMBEDDING_DIMENSIONS = 384   # all-MiniLM-L6-v2 produces 384-dim vectors
RERANKER_MODEL = os.getenv("RERANKER_MODEL", default="cross-encoder/ms-marco-MiniLM-L-6-v2")
LLM_MODEL = os.getenv("LLM_MODEL", default="google_genai:gemini-2.5-flash")
