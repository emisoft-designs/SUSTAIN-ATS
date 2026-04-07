# SUSTAIN-ATS Server — Google Cloud Run Setup & Deployment Guide

Complete guide to configure, build, and deploy the SUSTAIN-ATS Django server
to Google Cloud Run using the GitHub Actions CI/CD pipeline.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Prerequisites](#2-prerequisites)
3. [Google Cloud Project Setup](#3-google-cloud-project-setup)
4. [Enable Required APIs](#4-enable-required-apis)
5. [Container Registry](#5-container-registry)
6. [Service Account for GitHub Actions](#6-service-account-for-github-actions)
7. [GitHub Repository Secrets](#7-github-repository-secrets)
8. [First Deployment](#8-first-deployment)
9. [Post-Deployment Configuration](#9-post-deployment-configuration)
10. [Verifying the Deployment](#10-verifying-the-deployment)
11. [CI/CD Pipeline Reference](#11-cicd-pipeline-reference)
12. [Celery Worker & Beat on Cloud Run](#12-celery-worker--beat-on-cloud-run)
13. [Ongoing Deployments](#13-ongoing-deployments)
14. [Troubleshooting](#14-troubleshooting)
15. [Cost & Scaling Notes](#15-cost--scaling-notes)

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│  GitHub (emisoft-designs/SUSTAIN-ATS-SERVER)             │
│  push to main  →  GitHub Actions workflow (12 steps)     │
└───────────────────────────┬─────────────────────────────┘
                            │
              Single Docker image built once
              gcr.io/sustain-ats-server/sustain-ats-server:<sha>
                            │
              ┌─────────────┼──────────────┐
              ▼             ▼              ▼
┌─────────────────────────────────────────────────────────┐
│  Google Cloud Platform  (project: sustain-ats-server)    │
│                                                          │
│  Cloud Run Jobs (one-off per deploy):                    │
│    migrate-job-N       →  manage.py migrate              │
│    collectstatic-job-N →  manage.py collectstatic        │
│    superadmin-job-N    →  manage.py create_superadmin    │
│                                                          │
│  Cloud Run Services (long-running, same image):          │
│    sustain-ats-server         CMD: start web             │
│      Django/Daphne ASGI · port 8000 · public HTTPS       │
│                                                          │
│    sustain-ats-server-worker  CMD: start worker          │
│      Celery worker · port 8000 (health) · internal       │
│                                                          │
│    sustain-ats-server-beat    CMD: start beat            │
│      Celery Beat · port 8000 (health) · internal         │
│      min-instances=1 (always on — scheduler must run)    │
└──────────┬───────────────────────────────────────────────┘
           │
     ┌─────┴──────┐
     │  External  │
     │  Services  │
     └────────────┘
     Supabase Postgres   (database + auth)
     Upstash Redis x3    (cache/channels · broker · results)
     SendGrid            (email)
     Google Gemini/AI    (LLM)
```

**What this guide does NOT cover:**
- Custom domain / SSL certificate mapping
- Cloud CDN for static files

---

## 2. Prerequisites

### Local tools

| Tool | Install | Check |
|------|---------|-------|
| Google Cloud SDK | [cloud.google.com/sdk](https://cloud.google.com/sdk/docs/install) | `gcloud version` |
| Docker Desktop | [docker.com](https://www.docker.com/products/docker-desktop) | `docker version` |
| Git | already installed | `git version` |

### Accounts required

- Google Cloud account with billing enabled
- GitHub account with access to `emisoft-designs/SUSTAIN-ATS-SERVER`
- Supabase project already created and running
- Upstash account with 3 Redis databases created (cache, broker, result)

### Authenticate gcloud locally

```bash
gcloud auth login
gcloud auth application-default login
```

---

## 3. Google Cloud Project Setup

Your project ID is already set: **`sustain-ats-server`**

### 3a. Set as active project

```bash
gcloud config set project sustain-ats-server
```

Verify it is active:

```bash
gcloud config get-value project
# Expected output: sustain-ats-server
```

### 3b. Enable billing

Billing must be enabled for Cloud Run and Container Registry to work.

1. Go to [console.cloud.google.com/billing](https://console.cloud.google.com/billing)
2. Click **Link a billing account**
3. Select or create a billing account
4. Link it to `sustain-ats-server`

Or check via CLI:

```bash
gcloud beta billing projects describe sustain-ats-server
# billingEnabled: true  ← must show this
```

---

## 4. Enable Required APIs

Run this once. It takes ~1 minute.

```bash
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  iam.googleapis.com \
  iamcredentials.googleapis.com \
  --project=sustain-ats-server
```

Verify all are enabled:

```bash
gcloud services list --enabled --project sustain-ats-server --filter="name:(run.googleapis.com OR containerregistry.googleapis.com OR cloudbuild.googleapis.com)"
```

---

## 5. Artifact Registry

New GCP projects use **Artifact Registry** (not the legacy Container Registry)
to store Docker images. You must create the repository once before pushing.

### 5a. Create the Docker repository

```bash
gcloud artifacts repositories create sustain-ats-server --repository-format=docker --location=europe-west1 --description="SUSTAIN-ATS Server Docker images" --project=sustain-ats-server
```

### 5b. Configure Docker to authenticate with Artifact Registry

```bash
gcloud auth configure-docker europe-west1-docker.pkg.dev
```

Your images will be pushed to:

```
europe-west1-docker.pkg.dev/sustain-ats-server/sustain-ats-server/sustain-ats-server:<git-sha>
europe-west1-docker.pkg.dev/sustain-ats-server/sustain-ats-server/sustain-ats-server:latest
```

### 5c. Grant the service account push access

```bash
gcloud projects add-iam-policy-binding sustain-ats-server --member "serviceAccount:github-actions-deploy@sustain-ats-server.iam.gserviceaccount.com" --role "roles/artifactregistry.writer"
```

---

## 6. Service Account for GitHub Actions

GitHub Actions needs a Google Cloud identity to push images and deploy services.
This is a **deployment-only** identity — it has no effect on who can call your
running API (that is controlled by `--allow-unauthenticated` on the service).

### 6a. Create the service account

```bash
gcloud iam service-accounts create github-actions-deploy --display-name "GitHub Actions Deploy" --project sustain-ats-server
```

### 6b. Grant required roles

```bash
SA=github-actions-deploy@sustain-ats-server.iam.gserviceaccount.com
$SA = "github-actions-deploy@sustain-ats-server.iam.gserviceaccount.com" # powershell

# Deploy and manage Cloud Run services and jobs
gcloud projects add-iam-policy-binding sustain-ats-server --member "serviceAccount:$SA" --role "roles/run.admin"

# Push Docker images to Artifact Registry
gcloud projects add-iam-policy-binding sustain-ats-server --member "serviceAccount:$SA" --role "roles/artifactregistry.writer"

# Required to act as a service account when deploying
gcloud projects add-iam-policy-binding sustain-ats-server --member "serviceAccount:$SA" --role "roles/iam.serviceAccountUser"
```

**Why each role:**
- `roles/run.admin` — create/update/delete Cloud Run services and jobs
- `roles/artifactregistry.writer` — push and pull Docker images from Artifact Registry
- `roles/iam.serviceAccountUser` — Cloud Run deploy internally assumes a runtime
  service account; this role allows GitHub Actions to specify it

### 6c. Download the key JSON

```bash
gcloud iam service-accounts keys create gcp-key.json --iam-account github-actions-deploy@sustain-ats-server.iam.gserviceaccount.com
```

Open `gcp-key.json` in any text editor and **copy the entire contents**.
You will paste it into GitHub Secrets in the next step.

**Delete the file immediately after copying — never commit it:**

```bash
rm gcp-key.json
```

---

## 7. GitHub Repository Secrets

Go to:
`https://github.com/emisoft-designs/SUSTAIN-ATS-SERVER`
→ **Settings** → **Secrets and variables** → **Actions** → **New repository secret**

Add every secret in the tables below exactly as shown.

### 7a. GCP Secrets

| Secret name | Value |
|-------------|-------|
| `GCP_SA_KEY` | The entire JSON content copied from `gcp-key.json` in Step 6c |
| `GCP_PROJECT_ID` | `sustain-ats-server` |
| `GCP_REGION` | `europe-west1` *(or your preferred region, e.g. `us-central1`)* |

> **Region choice:** Pick the region closest to your users. Supabase is on
> `aws-eu-west-1` (Ireland), so `europe-west1` (Belgium) gives the lowest
> database latency.

### 7b. Django Secrets

| Secret name | Value |
|-------------|-------|
| `DJANGO_SECRET_KEY` | Your Django secret key from `.env` |
| `ALLOWED_HOSTS` | `localhost,127.0.0.1,sustain-ats-server.onrender.com` *(update after Step 9 with your Cloud Run URL)* |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:3000,https://your-frontend-domain.com` |

### 7c. Database (Supabase)

| Secret name | Value |
|-------------|-------|
| `DB_NAME` | `postgres` |
| `DB_USER` | `postgres.gytmrmztoqxefskjudph` |
| `DB_PASSWORD` | Your Supabase DB password |
| `DB_HOST` | `aws-1-eu-west-1.pooler.supabase.com` |
| `DB_PORT` | `6543` |
| `TD_CONNECTION_URL` | `postgresql://postgres:<password>@db.gytmrmztoqxefskjudph.supabase.co:5432/postgres?sslmode=require` |
| `POOL_CONNECTION_URL` | `postgresql://postgres.gytmrmztoqxefskjudph:<password>@aws-1-eu-west-1.pooler.supabase.com:5432/postgres` |

### 7d. Supabase

| Secret name | Value |
|-------------|-------|
| `SUPABASE_URL` | `https://gytmrmztoqxefskjudph.supabase.co` |
| `SUPABASE_KEY` | Your Supabase publishable key |
| `SUPABASE_ANON_KEY` | Your Supabase anon JWT |
| `SUPABASE_SERVICE_ROLE_SECRET` | Your Supabase service role JWT |
| `SUPABASE_JWT_PUBLIC_KEY` | Your Supabase JWT public key |
| `SUPABASE_BUCKET` | `SUSTAIN-ATS-BUCKET` |
| `SUPABASE_DOCUMENTS_BUCKET` | `candidate-documents` |

### 7e. Redis — Three Upstash Databases

| Secret name | Value |
|-------------|-------|
| `REDIS_URL` | `rediss://default:<token>@refined-katydid-36420.upstash.io:6379` |
| `UPSTASH_REDIS_REST_URL` | `https://refined-katydid-36420.upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | Token for refined-katydid (cache/channels DB) |
| `CELERY_BROKER_URL` | `rediss://default:<token>@funky-prawn-36493.upstash.io:6379` |
| `UPSTASH_BROKER_REST_URL` | `https://funky-prawn-36493.upstash.io` |
| `UPSTASH_BROKER_REST_TOKEN` | Token for funky-prawn (broker DB) |
| `CELERY_RESULT_BACKEND` | `rediss://default:<token>@gentle-foal-37064.upstash.io:6379` |
| `UPSTASH_BACKEND_REST_URL` | `https://gentle-foal-37064.upstash.io` |
| `UPSTASH_BACKEND_REST_TOKEN` | Token for gentle-foal (result backend DB) |

### 7f. Email

| Secret name | Value |
|-------------|-------|
| `EMAIL_HOST_PASSWORD` | Your SendGrid API key |
| `DEFAULT_FROM_EMAIL` | `noreply@sustain.com` |

### 7g. AI / LLM Keys

| Secret name | Value |
|-------------|-------|
| `ANTHROPIC_API_KEY` | Your Anthropic API key |
| `OPENAI_API_KEY` | Your OpenAI API key |
| `GOOGLE_API_KEY` | Your Google AI API key |
| `GOOGLE_CSE_ID` | Your Google Custom Search Engine ID |
| `OPENROUTER_API_KEY1` | Your OpenRouter API key |

### 7h. Model Configuration

| Secret name | Value |
|-------------|-------|
| `EMBEDDING_MODEL` | `all-MiniLM-L6-v2` |
| `RERANKER_MODEL` | `cross-encoder/ms-marco-MiniLM-L-6-v2` |
| `LLM_MODEL` | `google_genai:gemini-2.5-flash` |

### 7i. Superadmin

| Secret name | Value |
|-------------|-------|
| `ADMIN_EMAIL` | `admin@emsoftanalytics.com` |
| `ADMIN_PASSWORD` | Your superadmin password |
| `ADMIN_FIRSTNAME` | `Admin` |
| `ADMIN_LASTNAME` | `Emsoft` |

---

## 8. First Deployment

With all secrets configured, trigger the workflow by pushing to `main`.

### Option A — Empty commit (safest)

```bash
cd server
git commit --allow-empty -m "chore: trigger initial Cloud Run deployment"
git push origin master:main
```

### Option B — Trigger manually in GitHub

1. Go to `https://github.com/emisoft-designs/SUSTAIN-ATS-SERVER/actions`
2. Click **Deploy to Google Cloud Run**
3. Click **Run workflow** → **Run workflow**

### What happens (10 steps, ~8–12 minutes total)

| Step | Action | Duration |
|------|--------|----------|
| 1 | Checkout source code | ~10s |
| 2 | Authenticate to GCP using `GCP_SA_KEY` | ~15s |
| 3 | Set up Cloud SDK | ~20s |
| 4 | Configure Docker with gcloud credentials | ~10s |
| 5 | Build Docker image from `./server` and push to `gcr.io` | ~5–8 min |
| 6 | Cloud Run Job: `manage.py migrate --noinput` | ~30s |
| 7 | Cloud Run Job: `manage.py collectstatic --noinput --clear` | ~20s |
| 8 | Cloud Run Job: `manage.py create_superadmin` (idempotent) | ~20s |
| 9 | Deploy **web** service (`start web`) — public HTTPS | ~60s |
| 10 | Deploy **worker** service (`start worker`) — internal | ~60s |
| 11 | Deploy **beat** service (`start beat`) — internal, always-on | ~60s |
| 12 | Print all three service URLs | ~5s |

Monitor live at:
`https://github.com/emisoft-designs/SUSTAIN-ATS-SERVER/actions`

---

## 9. Post-Deployment Configuration

### 9a. Get your Cloud Run URL

After step 10 completes, the workflow log prints:

```
Service deployed to: https://sustain-ats-server-xxxxxxxxxx-ew.a.run.app
```

Copy this URL.

### 9b. Update ALLOWED_HOSTS secret

Go back to **GitHub → Settings → Secrets → `ALLOWED_HOSTS`** and update it to:

```
localhost,127.0.0.1,sustain-ats-server-xxxxxxxxxx-ew.a.run.app
```

Replace `sustain-ats-server-xxxxxxxxxx-ew.a.run.app` with your actual URL.

### 9c. Update CORS_ALLOWED_ORIGINS secret

Add your Next.js frontend production URL:

```
http://localhost:3000,https://your-nextjs-app.vercel.app
```

### 9d. Redeploy with updated secrets

```bash
cd server
git commit --allow-empty -m "chore: redeploy with updated ALLOWED_HOSTS"
git push origin master:main
```

### 9e. Map a custom domain (optional)

```bash
gcloud run domain-mappings create \
  --service sustain-ats-server \
  --domain api.yourdomain.com \
  --region europe-west1
```

Then add a CNAME record in your DNS pointing `api.yourdomain.com` to the
value provided by the command output.

---

## 10. Verifying the Deployment

### Health check

```bash
curl https://sustain-ats-server-xxxxxxxxxx-ew.a.run.app/api/v1/health/
# Expected: 200 OK
```

### Django Admin

Open in browser:

```
https://sustain-ats-server-xxxxxxxxxx-ew.a.run.app/admin/
```

Login with:
- **Email:** `admin@emsoftanalytics.com`
- **Password:** your `ADMIN_PASSWORD` secret value

### API schema / docs

```
https://sustain-ats-server-xxxxxxxxxx-ew.a.run.app/api/schema/
https://sustain-ats-server-xxxxxxxxxx-ew.a.run.app/api/docs/
```

### View live logs

```bash
gcloud run services logs tail sustain-ats-server \
  --region europe-west1 \
  --project sustain-ats-server
```

Or in the GCP Console:
**Cloud Run → sustain-ats-server → Logs**

### Describe the running service

```bash
gcloud run services describe sustain-ats-server \
  --region europe-west1 \
  --project sustain-ats-server
```

---

## 11. CI/CD Pipeline Reference

The workflow file is at `.github/workflows/deploy.yml`.
It triggers automatically on every push to `main`.

### Pipeline steps in detail

```
push to main
    │
    ├─ Step 1:  actions/checkout@v4
    ├─ Step 2:  google-github-actions/auth@v2  (uses GCP_SA_KEY)
    ├─ Step 3:  google-github-actions/setup-gcloud@v2
    ├─ Step 4:  gcloud auth configure-docker
    │
    ├─ Step 5:  docker build ./server
    │           → tags: gcr.io/sustain-ats-server/sustain-ats-server:<sha>
    │           →       gcr.io/sustain-ats-server/sustain-ats-server:latest
    │           docker push (both tags)
    │
    ├─ Step 6:  Cloud Run Job — migrate
    │           gcloud run jobs create migrate-job-<N>  (image + env vars)
    │           gcloud run jobs execute migrate-job-<N> --wait
    │           runs: python manage.py migrate --noinput
    │
    ├─ Step 7:  Cloud Run Job — collectstatic
    │           gcloud run jobs create collectstatic-job-<N>
    │           gcloud run jobs execute collectstatic-job-<N> --wait
    │           runs: python manage.py collectstatic --noinput --clear
    │
    ├─ Step 8:  Cloud Run Job — create_superadmin
    │           gcloud run jobs create superadmin-job-<N>
    │           gcloud run jobs execute superadmin-job-<N> --wait
    │           runs: python manage.py create_superadmin
    │           (idempotent — skips if admin already exists)
    │
    ├─ Step 9:  gcloud run deploy sustain-ats-server
    │           --image gcr.io/.../sustain-ats-server:<sha>
    │           --allow-unauthenticated   ← public API access
    │           --port 8000
    │           --memory 1Gi  --cpu 1
    │           --min-instances 0  --max-instances 10
    │           + all secrets injected as env vars
    │
    └─ Step 10: gcloud run services describe → print URL
```

### IAM vs public access — important distinction

The `github-actions-deploy` service account is used **only by GitHub Actions
to deploy**. It is not involved in runtime request handling.

The `--allow-unauthenticated` flag on the service makes the API publicly
reachable by anyone — including your Next.js frontend — without any Google
credentials. Authentication of actual users is handled by Supabase JWT
(httpOnly cookies), not GCP IAM.

---

## 12. Celery Worker & Beat on Cloud Run

### How it works — one image, three services

All three Cloud Run services (**web**, **worker**, **beat**) use the **exact
same Docker image**. The only difference is the `--args` flag passed to the
container, which changes which mode `manage.py start` runs:

| Cloud Run service | Args | What runs |
|-------------------|------|-----------|
| `sustain-ats-server` | `web` | Daphne ASGI server (Django API + WebSockets) |
| `sustain-ats-server-worker` | `worker` | Celery worker (processes async tasks) |
| `sustain-ats-server-beat` | `beat` | Celery Beat (schedules periodic tasks) |

The Dockerfile sets:
```
ENTRYPOINT ["python", "manage.py", "start"]
CMD ["web"]
```

So `--args "worker"` produces `python manage.py start worker` inside the
container, and `--args "beat"` produces `python manage.py start beat`.

### Why worker and beat need a health endpoint

Cloud Run requires every service to listen on port 8000 and respond to HTTP
requests — if no response comes back during startup, Cloud Run marks the
container unhealthy and restarts it continuously.

Celery worker and Beat are not HTTP servers, so `start.py` runs a minimal
daemon health server in a background thread **before** launching Celery as a
subprocess. The health endpoint at `GET /` returns `200 {"status":"ok"}`.

```
Container startup (worker/beat mode):
  1. _start_health_server()   → thread: HTTPServer on :8000 (daemon)
  2. subprocess.run(celery …) → foreground: Celery worker or Beat process
  3. sys.exit(returncode)     → if Celery exits, container exits too
                                 Cloud Run restarts it automatically
```

### Access control

The worker and beat services are deployed with `--no-allow-unauthenticated`.
They are **not publicly reachable** — they only respond to requests carrying
a valid Google identity token. Your Next.js frontend never talks to them
directly; they only consume tasks from the Upstash Redis broker queue.

### Scaling behaviour

| Service | `min-instances` | `max-instances` | Why |
|---------|----------------|----------------|-----|
| `web` | 0 | 10 | Scales to zero when idle; scales out under load |
| `worker` | 0 | 3 | Scales to zero when queue is empty |
| `beat` | **1** | 1 | Must always be running — exactly one Beat instance to avoid duplicate scheduled tasks |

> **Important:** `--concurrency 1` is set on both worker and beat. Cloud Run
> sends one concurrent request per container instance. Celery's own internal
> concurrency handles task parallelism within a single worker instance.

### Deployment steps (automated by workflow)

Steps 10 and 11 in the CI/CD pipeline deploy the worker and beat services
automatically on every push to `main`. No manual action required after the
first setup.

To deploy manually (e.g. for initial setup or rollback):

**Worker:**
```bash
gcloud run deploy sustain-ats-server-worker \
  --image gcr.io/sustain-ats-server/sustain-ats-server:latest \
  --args "worker" \
  --region europe-west1 \
  --no-allow-unauthenticated \
  --port 8000 \
  --min-instances 0 --max-instances 3 \
  --memory 1Gi --cpu 1 \
  --timeout 3600 --concurrency 1
  # + all --set-env-vars (same as web service)
```

**Beat:**
```bash
gcloud run deploy sustain-ats-server-beat \
  --image gcr.io/sustain-ats-server/sustain-ats-server:latest \
  --args "beat" \
  --region europe-west1 \
  --no-allow-unauthenticated \
  --port 8000 \
  --min-instances 1 --max-instances 1 \
  --memory 512Mi --cpu 1 \
  --timeout 3600 --concurrency 1
  # + all --set-env-vars (same as web service)
```

### Verifying worker and beat are running

List all three services:
```bash
gcloud run services list --region europe-west1 --project sustain-ats-server
```

Expected output:
```
SERVICE                      REGION        URL                               LAST DEPLOYED
sustain-ats-server           europe-west1  https://sustain-ats-server-...    ...
sustain-ats-server-worker    europe-west1  https://sustain-ats-server-...    ...
sustain-ats-server-beat      europe-west1  https://sustain-ats-server-...    ...
```

View worker logs:
```bash
gcloud run services logs tail sustain-ats-server-worker --region europe-west1
```

View beat logs:
```bash
gcloud run services logs tail sustain-ats-server-beat --region europe-west1
```

A healthy worker log shows:
```
[start] mode=worker
[start] Starting Celery worker (concurrency=4)...
[celery] celery@... ready.
```

A healthy beat log shows:
```
[start] mode=beat
[start] Starting Celery beat...
[celery] beat: Starting...
```

---

## 13. Ongoing Deployments

Every push to `main` automatically triggers a full deploy:

```bash
# Make your code changes, then:
git add <files>
git commit -m "feat: your change description"
git push origin master:main   # or main:main if you renamed the branch
```

The pipeline runs all 10 steps including migrations, collectstatic, and
superadmin creation (superadmin step is always safe to re-run — it skips
if the account already exists).

### Rolling back to a previous version

List recent revisions:

```bash
gcloud run revisions list \
  --service sustain-ats-server \
  --region europe-west1
```

Route 100% traffic to a specific revision:

```bash
gcloud run services update-traffic sustain-ats-server \
  --to-revisions sustain-ats-server-00003-xyz=100 \
  --region europe-west1
```

---

## 14. Troubleshooting

### Workflow fails at Step 2 (GCP auth)

**Symptom:** `Error: google-github-actions/auth failed`

**Fix:** The `GCP_SA_KEY` secret is malformed. Ensure you copied the **entire**
JSON content including the opening `{` and closing `}`. No extra whitespace or
line breaks before/after.

---

### Workflow fails at Step 5 (Docker build)

**Symptom:** Build exits with a non-zero code

**Fix:** Run the build locally to see the exact error:

```bash
cd server
docker build -t sustain-ats-server-test .
```

Common causes:
- `uv.lock` out of sync with `pyproject.toml` — run `uv lock` locally and commit the updated `uv.lock`
- Syntax error in a Python file introduced in the latest commit

---

### Workflow fails at Step 6 (migrations)

**Symptom:** Cloud Run Job exits with code 1

**Check the job logs:**

```bash
gcloud run jobs executions describe migrate-job-<N> \
  --region europe-west1

gcloud logging read \
  'resource.type="cloud_run_job" AND resource.labels.job_name="migrate-job-<N>"' \
  --project sustain-ats-server \
  --limit 50
```

Common causes:
- DB secrets wrong — verify `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`
- Supabase pooler requires SSL — `sslmode=require` is already set in `settings.py`
- Migration conflict — resolve locally with `python manage.py migrate`

---

### Workflow fails at Step 9 (deploy)

**Symptom:** `gcloud run deploy` fails

Common causes:
- `ALLOWED_HOSTS` not updated — after first deploy you must add the Cloud Run URL
- An env var secret name is misspelled in GitHub Secrets — names are case-sensitive

---

### Service starts but returns 500 errors

**View logs:**

```bash
gcloud run services logs tail sustain-ats-server \
  --region europe-west1
```

Common causes:
- Missing env var — check all secrets are present and non-empty
- `CORS_ALLOWED_ORIGINS` does not include your frontend origin
- Supabase connection refused — verify your Supabase project is active and not paused

---

### Django Admin CSS is missing (unstyled)

The `collectstatic` step in the workflow collects files inside the Cloud Run Job
container. For Admin CSS to render in the web service, you need **WhiteNoise**
to serve static files directly from the container image.

**Install WhiteNoise:**

```bash
cd server
uv add whitenoise
```

**Add to `settings.py` middleware** (immediately after `SecurityMiddleware`):

```python
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",   # ← add this line
    ...
]
```

**Add to `settings.py` static files config:**

```python
STATICFILES_STORAGE = "whitenoise.storage.CompressedManifestStaticFilesStorage"
```

**Add `collectstatic` to the Dockerfile** (in the runtime stage, before `USER django`):

```dockerfile
RUN DJANGO_SECRET_KEY=placeholder \
    ALLOWED_HOSTS=localhost \
    DB_NAME=placeholder DB_USER=placeholder DB_PASSWORD=placeholder \
    DB_HOST=localhost DB_PORT=5432 \
    SUPABASE_URL=https://placeholder.supabase.co \
    SUPABASE_ANON_KEY=placeholder \
    SUPABASE_SERVICE_ROLE_SECRET=placeholder \
    REDIS_URL=redis://localhost:6379 \
    python manage.py collectstatic --noinput --clear
```

Commit and push — the next deploy will bake static files into the image.

---

### Cloud Run Job already exists error

If a workflow run fails partway and you re-trigger it, the job name
(e.g. `migrate-job-42`) may already exist from the previous attempt.

**Delete the stale job manually:**

```bash
gcloud run jobs delete migrate-job-42 --region europe-west1 --quiet
gcloud run jobs delete collectstatic-job-42 --region europe-west1 --quiet
gcloud run jobs delete superadmin-job-42 --region europe-west1 --quiet
```

Then re-trigger the workflow.

---

## 15. Cost & Scaling Notes

### Cloud Run pricing (as of 2025)

Cloud Run is billed only when handling requests (serverless).

| Resource | Free tier | Rate beyond free |
|----------|-----------|-----------------|
| Requests | 2M / month | $0.40 / million |
| CPU | 180,000 vCPU-seconds / month | $0.00002400 / vCPU-second |
| Memory | 360,000 GB-seconds / month | $0.00000250 / GB-second |

With `--min-instances 0`, the service scales to zero when idle — you pay
nothing during quiet periods. Cold start adds ~2–4 seconds to the first
request after idle.

Set `--min-instances 1` if cold starts are unacceptable for your use case
(costs ~$10–15/month to keep one instance warm).

### Container Registry storage

Images are stored in Google Cloud Storage. Each image is ~400–600 MB.
GCS costs ~$0.02/GB/month. Clean up old images periodically:

```bash
# List all image digests
gcloud container images list-tags gcr.io/sustain-ats-server/sustain-ats-server

# Delete a specific old digest
gcloud container images delete gcr.io/sustain-ats-server/sustain-ats-server@sha256:<digest> --quiet
```

### Cloud Run Jobs

Jobs (migrations, collectstatic, superadmin) are charged only for the time
they run (~30–60 seconds each). Cost is negligible.

---

*Last updated: 2026-03-23 — v2.1.0*
