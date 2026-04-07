# SUSTAIN-ATS — Frontend → Backend Connection Debugging Guide

Symptoms: Vercel-deployed Next.js frontend cannot reach the Django backend on Cloud Run.

---

## Architecture recap

```
Vercel (Next.js)                    Cloud Run (Django / Daphne)
https://<app>.vercel.app   ──────►  https://sustain-ats-server-7rnw2fv3gq-ew.a.run.app/api/v1
                           axios
                           withCredentials: true
                           SameSite=None cookies
```

All API calls go through `lib/api-client.ts` → `constants/index.ts` → `NEXT_PUBLIC_API_URL`.
Auth uses httpOnly cookies set by Django (`access_token`, `refresh_token`), not localStorage.

---

## Check 1 — Is the backend reachable at all?

Run this from any terminal (not on the server):

```bash
curl -i https://sustain-ats-server-7rnw2fv3gq-ew.a.run.app/api/v1/health/
```

**Expected:** `HTTP/2 200` with a JSON body.

**If you get:**
- `Connection refused` / `ERR_CONNECTION_REFUSED` — Cloud Run service is down. Check the GitHub Actions deploy log for step 9.
- `404` — the `/api/v1/health/` endpoint doesn't exist. Try `/api/v1/` or `/admin/`.
- `400 Bad Request` with `"detail": "Invalid host"` — Django rejected the request. → Go to Check 3 (ALLOWED_HOSTS).
- `502 / 503` — Cloud Run container is starting up or crashed. Check logs:
  ```bash
  gcloud run services logs tail sustain-ats-server --region europe-west1 --project sustain-ats-server
  ```

---

## Check 2 — Is NEXT_PUBLIC_API_URL set in Vercel?

This is the most common cause of "frontend not connecting".

The local `client/.env` file is **not** deployed to Vercel. Vercel only uses environment
variables that you explicitly add in its dashboard.

**Verify:**
1. Go to Vercel → your project → **Settings** → **Environment Variables**
2. Look for `NEXT_PUBLIC_API_URL`

**Required value:**
```
NEXT_PUBLIC_API_URL=https://sustain-ats-server-7rnw2fv3gq-ew.a.run.app/api/v1
```

**If it is missing or wrong:**
1. Add / update it in the Vercel dashboard
2. **Redeploy** — Vercel bakes `NEXT_PUBLIC_*` vars into the JS bundle at build time.
   Changing the value without redeploying has no effect.
3. After redeploying, open browser DevTools → Network, make any API call,
   and confirm the request URL starts with the correct base URL.

---

## Check 3 — Is the Vercel URL in Django's ALLOWED_HOSTS?

Django rejects requests whose `Host` header is not in `ALLOWED_HOSTS`.
The error is a `400 Bad Request` with no useful body.

**Current `ALLOWED_HOSTS` GitHub secret value should be:**
```
localhost,127.0.0.1,sustain-ats-server-7rnw2fv3gq-ew.a.run.app
```

Note: `ALLOWED_HOSTS` is the Django backend's own hostname — not the Vercel URL.
The Vercel URL does NOT need to be in `ALLOWED_HOSTS` (it's not calling itself).
The Cloud Run hostname (`sustain-ats-server-7rnw2fv3gq-ew.a.run.app`) must be there.

**Verify:**
```bash
curl -i -H "Host: sustain-ats-server-7rnw2fv3gq-ew.a.run.app" \
  https://sustain-ats-server-7rnw2fv3gq-ew.a.run.app/api/v1/health/
```

If this returns `400`, update the `ALLOWED_HOSTS` secret in GitHub and redeploy.

---

## Check 4 — Is the Vercel URL in Django's CORS_ALLOWED_ORIGINS?

This is the most likely cause of API calls failing silently or with network errors
in the browser. The browser blocks the response; you never see the data.

**How to confirm it is a CORS error:**
1. Open Vercel-deployed app in Chrome/Firefox
2. Open DevTools → **Console**
3. Look for:
   ```
   Access to XMLHttpRequest at 'https://sustain-ats-server-...' from origin
   'https://<your-app>.vercel.app' has been blocked by CORS policy:
   No 'Access-Control-Allow-Origin' header is present on the requested resource.
   ```
4. Also check DevTools → **Network** → click the failing request → **Headers** tab.
   If the response has no `Access-Control-Allow-Origin` header, CORS is the problem.

**Fix:**

Go to GitHub → Settings → Secrets → `CORS_ALLOWED_ORIGINS` and set it to:
```
https://<your-app>.vercel.app
```

If you have multiple Vercel preview URLs, add them comma-separated:
```
https://<your-app>.vercel.app,https://<your-app>-git-main-yourname.vercel.app
```

Then redeploy the backend (push an empty commit to trigger the workflow):
```bash
cd server
git commit --allow-empty -m "chore: update CORS_ALLOWED_ORIGINS with Vercel URL"
git push origin main
```

**Important constraint:** Because the API uses `CORS_ALLOW_CREDENTIALS = True`
(required for httpOnly cookie auth), you cannot use `*` as the origin — you must
list each frontend origin explicitly.

---

## Check 5 — Cookie delivery (SameSite / Secure)

The Django backend sets auth cookies with:
```python
COOKIE_SECURE   = True    # requires HTTPS on both sides
COOKIE_SAMESITE = "None"  # required for cross-origin cookie delivery
```

And axios uses `withCredentials: true`.

**Requirements for cookies to be delivered cross-origin:**
| Requirement | Status |
|---|---|
| Backend on HTTPS | Cloud Run always HTTPS — OK |
| Frontend on HTTPS | Vercel always HTTPS — OK |
| `SameSite=None` on cookie | Set in `settings.py` — OK |
| `Secure=True` on cookie | Set in `settings.py` — OK |
| `CORS_ALLOW_CREDENTIALS = True` | Set in `settings.py` — OK |
| `CORS_ALLOWED_ORIGINS` is explicit (not `*`) | Must be set — see Check 4 |
| `withCredentials: true` in axios | Set in `api-client.ts` — OK |

If all the above are correct and cookies still aren't being sent:

1. Open DevTools → **Application** → **Cookies** → select the backend domain.
   After a successful login, you should see `access_token` and `refresh_token` here.
2. If the cookies are absent after login, the `Set-Cookie` response headers from
   the login endpoint are being blocked. Check the login request in the Network tab:
   - Does the response have `Set-Cookie` headers?
   - Do those headers include `SameSite=None; Secure`?
   - If yes but cookies don't appear: browser is blocking them (rare; try Chrome).

---

## Check 6 — Verify a login request end-to-end

Use curl to simulate what the browser does:

```bash
curl -i -X POST https://sustain-ats-server-7rnw2fv3gq-ew.a.run.app/api/v1/accounts/auth/login/ \
  -H "Content-Type: application/json" \
  -H "Origin: https://<your-app>.vercel.app" \
  -d '{"email": "admin@emsoftanalytics.com", "password": "<your-password>"}'
```

**Expected response headers:**
```
HTTP/2 200
access-control-allow-origin: https://<your-app>.vercel.app
access-control-allow-credentials: true
set-cookie: access_token=...; HttpOnly; Secure; SameSite=None; Path=/
set-cookie: refresh_token=...; HttpOnly; Secure; SameSite=None; Path=/
```

**If `access-control-allow-origin` is absent or `null`:** → CORS not configured (Check 4).
**If `set-cookie` is absent:** → Auth view not returning cookies; check Django logs.
**If status is `400`:** → `ALLOWED_HOSTS` issue (Check 3).
**If status is `500`:** → Backend error; check Cloud Run logs.

---

## Check 7 — Database / migration issues causing 500s

If the backend returns `500` errors on login or any data endpoint, the database
may not be fully migrated, or env vars may be wrong.

**Check migration status:**
```bash
gcloud logging read \
  'resource.type="cloud_run_job" AND resource.labels.job_name="migrate-job-13"' \
  --project sustain-ats-server \
  --limit 50
```
Replace `migrate-job-13` with your actual latest run number.

**Check backend service logs:**
```bash
gcloud run services logs tail sustain-ats-server \
  --region europe-west1 \
  --project sustain-ats-server \
  --limit 100
```

---

## Check 8 — FRONTEND_URL not set (password reset broken)

The `FRONTEND_URL` env var is used by Django to build password-reset email links.
It is currently not in the GitHub Actions workflow secrets.

Add it to GitHub Secrets:
```
FRONTEND_URL = https://<your-app>.vercel.app
```

And add it to the deploy step in `.github/workflows/deploy.yml` alongside the other
`--set-env-vars` flags:
```yaml
--set-env-vars "FRONTEND_URL=${{ secrets.FRONTEND_URL }}" \
```

---

## Systematic debug checklist

Work through these in order — each one eliminates a layer:

- [ ] **1. Backend is up** — `curl` the health endpoint returns 200
- [ ] **2. `NEXT_PUBLIC_API_URL` set in Vercel** — check Vercel dashboard, redeploy if changed
- [ ] **3. `ALLOWED_HOSTS` contains Cloud Run hostname** — GitHub secret is correct, backend redeployed
- [ ] **4. CORS error in browser console?** — add Vercel URL to `CORS_ALLOWED_ORIGINS` secret, redeploy backend
- [ ] **5. Cookie attributes correct** — `SameSite=None; Secure` visible in Network tab response headers
- [ ] **6. Login curl test passes** — response has `access-control-allow-origin` and `set-cookie`
- [ ] **7. No 500s** — Cloud Run logs are clean, migrations ran successfully
- [ ] **8. `FRONTEND_URL` set** — password reset emails link to the correct Vercel URL

---

## Quick-fix sequence (most common case)

If you just deployed for the first time and nothing connects:

**Step 1** — In Vercel dashboard, add environment variable:
```
NEXT_PUBLIC_API_URL = https://sustain-ats-server-7rnw2fv3gq-ew.a.run.app/api/v1
```
Redeploy the Vercel project (Deployments → Redeploy, or push a commit to the frontend repo).

**Step 2** — In GitHub Secrets, update `CORS_ALLOWED_ORIGINS`:
```
https://<your-app>.vercel.app
```

**Step 3** — In GitHub Secrets, update `ALLOWED_HOSTS`:
```
localhost,127.0.0.1,sustain-ats-server-7rnw2fv3gq-ew.a.run.app
```

**Step 4** — Trigger a backend redeploy to pick up the new secrets:
```bash
cd server
git commit --allow-empty -m "chore: update CORS and ALLOWED_HOSTS for Vercel"
git push origin main
```

**Step 5** — Test login from the Vercel URL with DevTools open.

---

*Last updated: 2026-03-23*
