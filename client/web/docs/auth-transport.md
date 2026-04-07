# Authentication Transport Architecture

This document defines the canonical data transport pattern between the Next.js
frontend and the Django backend, and explains why it is structured this way.

---

## Core principle: the browser carries authentication, not JavaScript

JWTs are never stored in `localStorage`, `sessionStorage`, or any JavaScript
variable.  Instead the Django backend writes them as `httpOnly; Secure;
SameSite=Lax` cookies on every login, token-refresh, and password-reset
response.  Because those cookies are `httpOnly`, JavaScript on the page
cannot read, copy, or forward them — they are only ever handled by the browser
kernel.

The browser attaches them automatically on every outgoing request to the
backend, provided `withCredentials: true` (Axios) / `credentials: 'include'`
(fetch) is set.  This is the **only** mechanism by which the JWT travels from
client to server.  The frontend never "sends" a token explicitly.

---

## Cookie inventory

| Cookie | httpOnly | Scope | Written by | Purpose |
|---|---|---|---|---|
| `access_token` | ✅ yes | backend domain | Django `_set_auth_cookies` | Authenticate every API request |
| `refresh_token` | ✅ yes | backend domain | Django `_set_auth_cookies` | Obtain a new `access_token` |
| `session_exp` | ❌ no | backend domain | Django `_set_auth_cookies` | Unix timestamp — token expiry hint for proactive refresh |
| `user_role` | ❌ no | frontend domain | `apiClient.setUserRole()` | Routing metadata (proxy + dashboard redirect) |
| `user_id` | ❌ no | frontend domain | `apiClient.setUserId()` | Routing metadata (ID-scoped URL construction) |

`session_exp` contains only a Unix timestamp — no token material — so making
it readable by JavaScript carries zero credential risk.

`user_role` and `user_id` are not secrets.  They are presence signals for the
edge proxy and the server-side dashboard redirect handler; the actual identity
authority is always the Django backend via JWT verification.

---

## Request flow: normal authenticated API call

```
Browser                          Next.js (edge)       Django
  │                                    │                  │
  │  GET /candidate/abc/               │                  │
  ├──────────────────────────────────► │                  │
  │                                    │  cookie: user_role present?
  │                                    │  yes → NextResponse.next()
  │                                    ├─────────────────►│
  │                                    │  Cookie: access_token=<httpOnly>
  │                                    │                  │ SupabaseJWTAuthentication
  │                                    │                  │   1. extract from cookie
  │                                    │                  │   2. decode JWT header → alg
  │                                    │                  │   3. RS256: fetch JWKS, verify sig
  │                                    │                  │   4. verify exp, aud, iat
  │                                    │                  │   5. resolve Django user from sub
  │                                    │                  │   6. check permission_classes
  │                                    │◄─────────────────┤
  │  200 + JSON payload (no tokens)    │                  │
  │◄───────────────────────────────────┤                  │
```

The frontend receives a plain JSON object.  It never sees a token — not in the
response body, not in a header.

---

## Request flow: proactive token refresh

The `api-client.ts` request interceptor checks `session_exp` before every
outgoing request:

```
remaining = session_exp_cookie - Date.now() / 1000

if remaining > 300s   → proceed immediately (no refresh needed)
if remaining ≤ 300s   → POST /auth/refresh/ first, then original request
if session_exp absent → proceed; reactive interceptor handles any 401
```

The proactive refresh **eliminates** the user-visible `401 → refresh → retry`
cycle for normal browser usage.  The reactive 401 interceptor exists only as a
safety net for edge cases (clock skew, server-side revocation, browser woke
from sleep).

---

## Request flow: login

```
POST /accounts/auth/login/  { email, password }
         │
         │  Django LoginView
         │    1. Validate credentials against Supabase
         │    2. _set_auth_cookies(response, access_token, refresh_token)
         │       • access_token  → httpOnly cookie
         │       • refresh_token → httpOnly cookie
         │       • session_exp   → non-httpOnly Unix timestamp cookie
         │    3. Response body: { user, token_type, expires_in }
         │       ← NO access_token or refresh_token in body
         ▼
Frontend LoginMutation.onSuccess(data)
  1. apiClient.setUserRole(data.user.role)  → writes user_role cookie
  2. apiClient.setUserId(data.user.id)      → writes user_id cookie
  3. queryClient.setQueryData(QUERY_KEYS.me, data.user)  → seeds /me cache
  4. router.push('/dashboard')
         │
         ▼
GET /dashboard  (Next.js route handler)
  reads user_role + user_id cookies → 307 → /candidate/{id}/
```

---

## Request flow: logout

```
POST /accounts/auth/logout/
         │
         │  Django LogoutView
         │    1. Revoke session / token with Supabase
         │    2. _clear_auth_cookies(response)
         │       • delete access_token, refresh_token, session_exp cookies
         ▼
Frontend LogoutMutation.onSettled()   ← fires on success AND error
  1. apiClient.clearTokens()
     • erases user_role, user_id, session_exp (proactive — backend cleared the rest)
  2. queryClient.clear()    ← prevents cross-session data leakage
  3. router.push('/sign-in')
```

`onSettled` (not `onSuccess`) guarantees cleanup even if the network call fails.

---

## Request flow: password reset confirmation

Supabase delivers the reset link to the user's email.  The link contains
either:
- `#access_token=<recovery_token>&type=recovery`  (implicit flow)
- `?token_hash=<hash>&type=recovery`              (PKCE flow)

**This is a one-time Supabase recovery token, not a session JWT.**  The
frontend extracts it from the URL and passes it to the backend as a request
body field.  Django forwards it to Supabase to verify the recovery claim,
then issues a fresh session and writes new httpOnly cookies — exactly as in
the login flow.

After the backend responds, the recovery token in the URL is discarded.  The
frontend writes routing cookies and seeds the query cache from `res.user`, then
routes to `/dashboard`.

---

## Backend enforcement

Every protected view is gated by two independent mechanisms:

1. **`SupabaseJWTAuthentication`** (default for all views via `REST_FRAMEWORK`
   settings): extracts the JWT from the `access_token` cookie (or
   `Authorization: Bearer` header for non-browser clients), verifies the
   signature via Supabase JWKS (RS256/ES256) or `SUPABASE_JWT_SECRET`
   (HS256 fallback), and resolves the Django user from the `sub` claim.

2. **Permission classes** declared on every view (`IsAuthenticated`,
   `IsAdminUser`, `IsRecruiterOrAdmin`, etc.).  Public auth endpoints
   explicitly set `AllowAny`.

A request with an absent, expired, or tampered token never reaches business
logic — `SupabaseJWTAuthentication.authenticate()` raises `AuthenticationFailed`
(→ HTTP 401) before the view method executes.

---

## Frontend session state: React Query

The `/me` endpoint is treated as a normal server-state query:

```typescript
useQuery({
  queryKey:  QUERY_KEYS.me,
  queryFn:   () => authService.getMe(),
  enabled:   authService.isAuthenticated(),  // false when user_role cookie absent
  staleTime: STALE_TIMES.MEDIUM,
  retry:     false,
})
```

`isAuthenticated()` reads only the `user_role` cookie — no JWT decoding.
On SSR it returns `false` (window guard), preventing a guaranteed-401
round-trip and hydration mismatches.

The frontend is **stateless with respect to authentication**: it holds a cached
copy of the user object but has no knowledge of the JWT itself.  Session
validity is enforced exclusively by the backend on every API call.

---

## Two-layer route protection (frontend)

| Layer | Where | Mechanism | What it checks |
|---|---|---|---|
| 1. `proxy.ts` | Next.js edge | Cookie presence | `user_role` cookie exists? |
| 2. `AuthGuard` | React client | React Query `/me` | Valid session + correct role? |

Layer 1 is cheap (no JS bundle, no DB hit) and handles the common case of an
unauthenticated visitor hitting a protected URL.  Layer 2 provides role
enforcement and handles token expiry / revocation that Layer 1 cannot detect
(it doesn't decode the JWT).

---

## What the frontend never does

- Reads `access_token` or `refresh_token` cookies (they are `httpOnly`)
- Stores tokens in `localStorage` or `sessionStorage`
- Decodes a JWT (no `atob`, no `jwt-decode` library)
- Passes tokens as `Authorization` headers (the browser does it implicitly)
- Returns token material from any server action or API route
