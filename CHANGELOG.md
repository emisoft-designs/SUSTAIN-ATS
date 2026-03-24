# SUSTAIN-ATS Client — Changelog

All notable changes to the Next.js frontend are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versions follow [Semantic Versioning](https://semver.org/).

Version numbers are kept in sync with the server releases they are paired with:
`v2.x` on the client corresponds to `v2.x` on the server.

---

## [2.2.0] — 2026-03-24

### Security — BFF Authentication & Transport Architecture

The client now operates as a stateless consumer of authentication: JWTs are
never accessible to JavaScript. All session management is delegated to the
browser cookie store and enforced server-side by Django on every request.

#### `lib/api-client.ts` — Rewritten

##### Changed — BFF token model
- `withCredentials: true` was already set; this release ensures the entire
  authentication stack honours it consistently.
- **Proactive refresh request interceptor** — reads the `session_exp`
  non-httpOnly cookie (Unix timestamp written by the Django backend) before
  every outgoing request. If fewer than 300 seconds remain, fires
  `POST /auth/refresh/` before the original request proceeds. This eliminates
  the user-visible `401 → refresh → retry` round-trip for normal browser usage.
- `AUTH_ENDPOINTS` list promoted from inside the response interceptor to module
  scope so both interceptors share the same exclusion list.
- Cookie helpers added at module level: `getCookie(name)` and
  `sessionSecondsRemaining()` — zero-cost string split + parseInt, no network.
- **`clearTokens()`** now also erases the `session_exp` cookie so the proactive
  interceptor stops triggering immediately after logout.

#### `types/auth.types.ts`

##### Changed — Token fields removed from response shapes
- **Breaking (was already broken by server v2.2.0)**: `access_token` and
  `refresh_token` removed from `AuthTokens` and `AuthResponse`. These fields
  were never populated by the server after v2.2.0; removing them from the type
  prevents any future code from attempting to consume them.
- **Removed** `RefreshTokenRequest` interface — the refresh endpoint now reads
  exclusively from the `refresh_token` httpOnly cookie; no request body field
  is accepted.
- **Added** `PasswordResetConfirmResponse { detail: string; user: AuthUser | null }`
  matching the updated server response shape.

#### `services/auth.service.ts`

##### Changed
- `refreshToken()` — parameter removed; always sends an empty body `{}`.
  The backend reads the `refresh_token` httpOnly cookie only.
- `confirmResetPassword()` — return type changed from `AuthResponse` to
  `PasswordResetConfirmResponse`.

#### `providers/auth-provider.tsx`

##### Changed
- Updated architecture comments in the module docblock to accurately describe
  the tokens-never-in-body model and the `session_exp` proactive refresh
  mechanism.

#### `app/(protected)/dashboard/route.ts`

##### Fixed
- Removed stale references to `localStorage` and `apiClient.syncCookies()` in
  the file header comment. Both were relics of an earlier implementation.
  Routing cookies (`user_role`, `user_id`) are `Max-Age=7d` `document.cookie`
  entries that persist across reloads natively — no backup mechanism exists or
  is needed.

#### `docs/auth-transport.md` — New

##### Added
- Canonical specification of the cookie-based session transport model:
  - Full cookie inventory (name, httpOnly flag, written by, purpose)
  - Request flow diagrams: normal API call, proactive refresh, login, logout,
    password-reset confirmation
  - Backend enforcement model (`SupabaseJWTAuthentication` + permission classes)
  - Two-layer route protection table (`proxy.ts` edge + `AuthGuard` React)
  - Legal note: authentication cookies are "strictly necessary" under GDPR /
    ePrivacy Directive — no consent banner required for session cookies
  - Explicit list of what the frontend must never do with token material

### Legal / Compliance Note

The `httpOnly` session cookies (`access_token`, `refresh_token`) are strictly
necessary for delivering the authenticated service explicitly requested by the
user. Under GDPR Article 6(1)(b) and the ePrivacy Directive Recital 25,
strictly-necessary cookies are exempt from prior consent requirements. Users
must still be informed of their use via a transparent privacy/cookie policy, but
no accept/reject banner is required. Analytics or tracking cookies — should
they ever be introduced — would require separate, opt-in consent.

---

## [2.1.0] — 2026-03-24

### Bug Fixes

#### `services/auth.service.ts`

##### Fixed
- `email_frequency` enum values aligned with Django API serializer:
  `"daily"` → `"daily_digest"`, `"weekly"` → `"weekly_digest"`. Mismatched
  values caused silent serializer rejection on the server.

---

## [2.0.0] — 2026-03-23

### Features — Mobile-First UI, Cookie Auth, Real-Time Chat

#### Architecture

- Adopted `httpOnly` cookie–based authentication (precursor to full BFF in v2.2.0).
  Axios `withCredentials: true` set globally; JWT no longer stored in `localStorage`.
- Floating chat panel refactored as a portal-based overlay, decoupled from page layout.

#### New screens / components

- **Board dashboard** (`/board/{id}/`) — board-member view with pipeline analytics,
  committee agenda, and board-level KPIs.
- **Spinner system** — `<GlobalSpinner>`, `<SectionSpinner>`, `<InlineSpinner>`
  components with configurable size, label, and overlay modes.
- **Application-anchored candidates** — candidate cards linked to specific applications
  rather than free-floating, preserving pipeline context.
- **Real-time WebSocket chat** — recruiter ↔ candidate direct messaging over Django
  Channels; auto-reconnect on disconnect; unread badge counter.
- **Recruiter messages panel** — threaded conversation list with status indicators and
  read receipts.
- **Mobile-first responsive layouts** — all dashboard pages adapted for small viewports
  with collapsible navigation and touch-friendly controls.

---

## [1.0.0] — 2026-03-22

### Initial Release

- Protected route structure under `app/(protected)/` with role-scoped URL paths:
  `/candidate/{id}/`, `/recruiter/{id}/`, `/interviewer/{id}/`, `/admin/{id}/`,
  `/board/{id}/`.
- `proxy.ts` edge middleware — presence-check on `user_role` cookie; redirects
  unauthenticated visitors to `/sign-in` and authenticated users away from auth pages.
- `AuthProvider` — React Query–backed session management; `/me` query enabled only
  when `user_role` cookie is present (prevents SSR hydration mismatch).
- `AuthGuard` client component — role-based redirect enforcement after React Query
  resolves the session.
- Sign-in and sign-up forms with Zod schema validation.
- `apiClient` (Axios) with reactive 401 → refresh → retry interceptor.
- Role-aware dashboard scaffolding for candidate, recruiter, interviewer, admin, and
  board roles.
