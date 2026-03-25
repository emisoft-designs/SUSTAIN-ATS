# SUSTAIN-ATS Client — Changelog

All notable changes to the Next.js frontend are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/).
Versions follow [Semantic Versioning](https://semver.org/).

Version numbers are kept in sync with the server releases they are paired with:
`v2.x` on the client corresponds to `v2.x` on the server.

---

## [2.6.8] — 2026-03-25

### Fixed — `super_admin` redirected to 404 after login

#### `components/auth/auth-guard.tsx`
- Added `ROLE_PATH` map (mirroring `dashboard/route.ts` `ROLE_BASE`) so the cross-role guard computes the correct URL prefix for each role. Previously the guard derived the prefix directly from `user.role`, producing `/super_admin/{id}/` for super-admin users — a route that does not exist. `super_admin` now correctly resolves to the `/admin` prefix, matching the server-side redirect in `dashboard/route.ts`.

---

## [2.6.5] — 2026-03-25

### Fixed — Interview system type alignment & build

#### `types/interview.types.ts`
- **`InterviewProcess`** — added all enriched fields now returned by the backend serializer: `application_id`, `candidate_name`, `candidate_email`, `candidate_avatar`, `job_title`, `job_id`, `company_name`, `stage`, `ai_score`, `human_score`, `final_score`, `live_interview` (singular), `live_interviews` (plural), `question_bank` (alias).
- **`InterviewQuestion`** — `text` and `question` both optional to support both AI-assistant shape (`text`) and `QuestionBank` shape (`question`); `category`, `difficulty`, `question_type`, `ai_generated`, `selected` added.
- **`WrittenAssessment`** — added `process` (UUID), `process_id`, `deadline`, `due_date`, `ai_score`, `score`, `ai_feedback`; aligned with backend serializer field names.
- **`AssessmentAnswer`** — added `question` / `answer` (backend names) alongside existing `question_id` / `answer_text` aliases; added `ai_comment`.
- **`LiveInterview`** — added `process`, `process_id`, `location`, `duration_min`, `ai_notes`, `ai_metrics`, `human_notes`; `notes` kept as alias for `human_notes`.

#### `types/auth.types.ts`
- **`AuthContextValue`** — added `refreshSession: () => Promise<void>` to match the implementation already present in `providers/auth-provider.tsx`.

#### `components/recruiter/interviews.tsx`
- `StatusBadge` prop widened from `InterviewStatus` to `string` (process status values like `pending`/`active` are not live-interview statuses); uses `as InterviewStatus` cast at the `Record` index site.

#### `components/shared/markdown-renderer.tsx` (new — now tracked)
- `inline` prop removed (deleted in react-markdown v9); replaced with `match`-based discriminator for block vs inline code.
- `style` prop cast to `any` to satisfy `@types/react-syntax-highlighter` shape.
- Spread of unknown `node` prop removed from `SyntaxHighlighter`.

#### `components/shared/floating-chat.tsx`
- Welcome text rewritten as proper Markdown strings; imports and renders via `MarkdownRenderer` so formatting (bold, lists) is applied correctly.

#### `providers/auth-provider.tsx`
- **`refreshSession`** — new `useCallback` that invalidates the `/me` query cache, exposed in context (type now declared in `AuthContextValue`).
- Login `onSuccess` now also calls `queryClient.invalidateQueries` after seeding the cache to ensure staleness is reset.
- Session query `enabled` guard updated to `typeof window !== "undefined"` to avoid SSR hydration mismatch.

#### `hooks/use-candidates.ts`
- `useUpdateMyProfile` — invalidates `QUERY_KEYS.me` on success so the auth context user reflects profile changes immediately.

### Added — `package.json` / `pnpm-lock.yaml`
- `@types/react-syntax-highlighter` added as a dev dependency to resolve implicit `any` type errors on `react-syntax-highlighter` imports.

---

## [2.6.3] — 2026-03-25

### Added — Admin Knowledge Base management UI

#### `services/knowledge.service.ts` (new)
Full service layer for the assistant knowledge management API:
- `listDocuments`, `getActiveDocument`, `createDocument`, `updateDocument`, `deleteDocument`, `activateDocument`
- `uploadFile(file)` — multipart upload to Django → Supabase `knowledge-docs` bucket; returns public URL
- `listEscalations`, `listOpenEscalations`, `updateEscalation`

#### `hooks/use-knowledge.ts` (new)
React Query hooks: `useKnowledgeDocuments`, `useActiveKnowledgeDocument`, `useCreateKnowledgeDocument`, `useDeleteKnowledgeDocument`, `useActivateKnowledgeDocument`, `useUploadKnowledgeFile`, `useEscalations`, `useOpenEscalations`, `useUpdateEscalation`.

#### `components/admin/knowledge.tsx` (new)
Admin Knowledge Base page component:
- Lists all knowledge documents as cards showing title, version, source type (URL/Google Drive), embed status badge (Pending / Embedding / Ready / Failed), chunk count, and uploader.
- **Add Document dialog** — source type selector (File Upload/URL vs Google Drive), drag-and-drop file picker for PDF/DOCX/Markdown with "or paste a URL" fallback, Google Drive URL input with service account hint.
- **Activate** — one-click activation deactivates the current document and starts background embedding.
- **Delete** — alert dialog with active-document warning.
- Open Escalation Tickets section — lists unresolved assistant escalations with inline status transitions (Open → In Review → Resolved).

#### `app/(protected)/admin/[id]/knowledge/page.tsx` (new)
Route for the knowledge management page.

#### `constants/index.ts`
- `BookOpen` icon added to lucide-react import.
- `Knowledge Base` entry added to `ADMIN_DASHBOARD_SIDENAV_ITEMS` (between Email and System Config).

---

## [2.6.0] — 2026-03-25

### Features

#### `components/recruiter/dashboard.tsx`
- **Recruiter dashboard overhaul** — replaced placeholder stats with live data from `useRecruiterDashboard`, `useApplications`, and `useJobs` hooks.
- Recent Applications section shows the latest 6 candidates with name initials, stage badge, and applied date.
- Active Jobs section lists up to 4 open jobs with applicant counts.
- Fixed navigation links: "Post New Job", "View All Applications", and "Manage All Jobs" now include the required `/[id]/` path segment (were pointing to non-existent `/recruiter/jobs` etc.).

#### `app/(auth)/layout.tsx`
- **Auth guard** — authenticated users visiting `/sign-in`, `/sign-up`, or any sign-up variant are now redirected to `/dashboard` instead of seeing the form. Shows `PageSpinner` while session is resolving.

### Fixed

#### `components/jobs/jobs-list.tsx` · `app/(protected)/candidate/[id]/jobs/page.tsx`
- Gated AI-match badge and authenticated actions (Save, Apply) behind `isAuthenticated` — unauthenticated users on the public jobs page no longer see "Quick Apply" buttons that would silently fail.
- Added "Sign Up to Apply" CTA for unauthenticated visitors.

#### `hooks/use-auth.ts`
- Prevented stale `isAuthenticated=true` state persisting after `session_exp` cookie expired on the client, eliminating a flash of protected content before the next request confirmed the session was gone.

#### `components/auth/sign-in-form.tsx` · `lib/api-client.ts`
- Hardened `toast.error()` calls against non-string DRF error shapes. `detail` can be an object or array in some error responses; a `typeof` guard now ensures only strings reach the Toaster (fixes "Objects are not valid as a React child" runtime crash).
- `normalizeError` in `api-client.ts` updated with a `toStr()` helper that safely handles `string`, `string[]`, and object `detail` values.

#### `components/candidate/recommended-job-cards.tsx`
- **Quick Apply** button now opens the `QuickApplyModal` inline instead of navigating to `/jobs/${id}/apply` (which returned 404). Uses the existing `matchScoreToUIJobPost` converter and wires up `useCreateApplication`.
- Fixed "Complete Profile" and "View All" links — were plain double-quoted strings containing `${candidateId}` literally (not interpolated); converted to template literals.

#### `components/candidate/application-timeline.tsx`
- Fixed "Browse Jobs" empty-state link — same broken double-quoted string pattern; converted to template literal.

---

## [2.5.0] — 2026-03-24

### Features — Responsive Job Grid, Pagination & View-Job Dialog Improvements

#### `components/jobs/jobs-list.tsx`

##### Added
- **`columns` prop** (`2 | 3`, default `3`) — controls the responsive grid breakpoints.
  - `columns=2` (dashboard): `1 col → sm:2 cols` — focused layout for authenticated views.
  - `columns=3` (public): `1 col → sm:2 cols → xl:3 cols` — wider layout for the public jobs route.
- **`currentPage`, `totalPages`, `onPageChange` props** — optional pagination controls.
  Renders a shadcn `<Pagination>` bar below the grid with previous/next buttons, numbered
  page links, and ellipsis sentinels. During background refetches the bar dims (`opacity-60`)
  for an optimistic loading feel without blocking interaction.

#### `components/jobs/job-page-content.tsx`

##### Changed
- All three `<JobsList>` instances (All Jobs, Recommended, My Postings) pass `columns={3}`.
- All Jobs and My Postings tabs wired to `page`, `totalPages`, and `setPage` from `useJobsPage`.
- Recommended tab omits pagination — full result set is returned by the matching API.

#### `components/candidate/jobs.tsx`

##### Added
- `PAGE_SIZE = 12`; `page` state with `useEffect` auto-reset on filter changes.
- `page` and `page_size` included in `queryFilters` for `useJobs`.
- `totalPages` derived from `jobsData.count`; pagination props wired to `<JobsList>`.
- `columns={2}` for the tighter dashboard layout.

#### `hooks/use-jobs-page.ts`

##### Added
- `PAGE_SIZE = 12` module constant.
- `page` state in `useJobFilters`; `page` + `page_size` included in `queryFilters`.
- `useEffect` resets `page` to 1 whenever any filter term changes.
- `page`, `setPage`, `totalPages` exposed from `useJobsPage`.

#### `components/jobs/view-job-modal.tsx`

##### Changed
- Header metadata row now shows `experience_level` (Tag icon) and a `Remote` badge
  (Wifi icon) when `job.remote === true`.
- Responsibilities section added between "Job Description" and "Requirements".

---

## [2.4.0] — 2026-03-24

### Features — Jobs List Grid Overhaul & Auth-Aware Chatbot

#### `components/jobs/`

##### Added
- **`match-detail-modal.tsx`** — candidate-facing AI match breakdown dialog. Uses
  pre-loaded `match_breakdown` from `UIJobPost` (no extra API call). Shows overall
  score pill, animated score bars (semantic similarity / cross-encoder / weighted),
  AI justification, strengths, and gaps. Falls back gracefully when no breakdown
  is available.
- **`filters.tsx`** — rewritten as `JobFiltersSidebar`. Vertical, collapsible
  filter panel with sections for Status, Location, Job Type, and Department. Each
  section is keyboard-accessible (`aria-expanded`, `aria-controls`). Includes
  debounced search input, Sort-by select, active filter chips, and a clear button.
  Accepts `onApply?` prop for the mobile Sheet's "Show results" button.

##### Changed
- **`match-score-badge.tsx`** — added `onClick?: () => void` prop. Renders as an
  accessible `<button>` (with `stopPropagation` and focus-visible ring) when
  `onClick` is provided; static `<div>` otherwise. Removed the previous tooltip
  breakdown (that role now belongs to `MatchDetailModal`).
- **`job-card.tsx`** — added `onMatchScoreClick?: (job: UIJobPost) => void` prop
  passed through to `MatchScoreBadge`. Changed root element from `motion.div` to
  `motion.article` for semantic HTML. Removed `viewMode` prop (grid-only layout).
- **`jobs-list.tsx`** — removed `viewMode` prop entirely (always grid). Added
  `onMatchScoreClick` forwarded to `JobCard`. Grid: `1 col → sm:2 → xl:3`.
  Semantic `<ul>/<li>` markup with `role="list"` and `aria-label`. Loading and
  empty states have `role="status"`.

#### `components/jobs/job-page-content.tsx`

##### Changed
- Removed list/grid view toggle — layout is grid-only.
- Two-column layout: sticky `<aside>` sidebar (desktop, `lg+`) with
  `JobFiltersSidebar`; mobile filter button (Sheet drawer) for smaller screens.
- Imports `MatchDetailModal`; wires `onMatchScoreClick={setMatchScoreJob}` on
  all `JobsList` usages for candidates.
- `MatchDetailModal` rendered at page level, opening on match-score badge click.

#### `hooks/use-jobs-page.ts`

##### Removed
- `ViewMode` type export (`'grid' | 'list'`).
- `viewMode` / `setViewMode` state.

##### Added
- `matchScoreJob` / `setMatchScoreJob` state (`UIJobPost | null`) for
  `MatchDetailModal`.

#### `components/shared/floating-chat.tsx`

##### Changed
- Integrated `useAuth` — reads `user`, `isAuthenticated`, and role at runtime.
- **Role-aware welcome message**: visitors see the public programme intro with a
  sign-in nudge; candidates see a personalised greeting; recruiters/admins see a
  staff-specific message.
- **Role-aware quick prompts**: visitor / candidate / recruiter each receive a
  contextually relevant prompt set shown after the welcome message.
- **Auth status in header**: when signed in, displays the user's first name and
  role beneath the assistant title instead of the generic programme tagline.
- **Sign-in CTA in footer**: anonymous users see a "Sign in for personalised
  assistance" link (with `LogIn` icon) above the footer disclaimer.

---

## [2.3.0] — 2026-03-24

### Features & Bug Fixes — ApplicationVideo Domain Sync, Error Surfacing, API Client Fix

Mirrors server v2.3.0: `CandidateVideo` removed from the client; `ApplicationVideo`
wired end-to-end (types → service → hooks → query keys). Three bugs fixed:
profile data disconnect (error message propagation), bio generation failure
(null-handling), and CV WebSocket disconnect message (cookie default).

---

#### `types/candidate.types.ts`

##### Removed
- `CandidateVideo` interface — model deleted on the server.
- `CandidateVideoPayload` interface.
- `videos: CandidateVideo[]` field from `CandidateProfile`.

##### Added
- `harmonized_cv_url: string` field on `CandidateProfile` — previously cast as
  `(profile as any).harmonized_cv_url`; now properly typed.

---

#### `types/applications.types.ts`

##### Added
- `ApplicationVideoType = 'intro' | 'assessment'` — mirrors `ApplicationVideo.video_type`
  choices on the server.
- `ApplicationVideo` interface — full shape returned by the server:
  `id`, `application`, `video_type`, `video_url`, `duration_sec`, `transcript`,
  `ai_score`, `ai_feedback`, `reviewed`, `created_at`, `updated_at`.
- `ApplicationVideoPayload` interface — subset accepted on create:
  `video_type`, `video_url`, `duration_sec?`.

---

#### `services/candidate.service.ts`

##### Removed
- `CandidateVideo` and `CandidateVideoPayload` imports.
- `listVideos()`, `uploadVideo()`, and `deleteVideo()` methods — replaced by
  `ApplicationVideoService` methods in `applications.service.ts`.

---

#### `services/applications.service.ts`

##### Added
- `ApplicationVideo` and `ApplicationVideoPayload` imports from
  `types/applications.types.ts`.
- `listApplicationVideos(applicationId: string)` — `GET /applications/{id}/videos/`.
- `submitApplicationVideo(applicationId: string, data: ApplicationVideoPayload)` —
  `POST /applications/{id}/videos/`.

---

#### `constants/index.ts`

##### Changed — `QUERY_KEYS`
- Removed `videos` and `video` keys from the `candidates` namespace.
- Added to the `applications` namespace:
  - `videos: (applicationId) => ['applications', 'videos', applicationId]`
  - `video:  (applicationId, videoId) => ['applications', 'videos', applicationId, videoId]`

---

#### `hooks/use-candidates.ts`

##### Removed
- `CandidateVideoPayload` import.
- `useCandidateVideos()`, `useUploadVideo()`, and `useDeleteVideo()` hooks.

---

#### `hooks/use-applications.ts`

##### Added
- `ApplicationVideoPayload` import.
- `useApplicationVideos(applicationId)` — React Query `useQuery` backed by
  `applicationsService.listApplicationVideos`. Enabled only when `applicationId`
  is truthy.
- `useSubmitApplicationVideo()` — `useMutation` backed by
  `applicationsService.submitApplicationVideo`. `onSuccess` invalidates
  `QUERY_KEYS.applications.videos(applicationId)` so the list refreshes
  automatically after a successful upload.

---

#### `lib/api-client.ts`

##### Fixed — `normalizeError` message priority
- `normalizeError` now checks `data.message` before `data.detail`.
  `ActionResponseMixin` (used by all backend viewsets) returns
  `{status, message}` — not DRF's default `{detail}` shape. Previously the
  error message was silently dropped and replaced by the generic Axios message.
- Priority order: `data.message` → `data.detail` → `error.message` →
  `"An unexpected error occurred"`.

---

#### `components/candidate/profile.tsx`

##### Fixed — bio generation error surfacing
- `onError` handler in the generate-bio mutation now surfaces `err?.message`
  in the toast notification. Previously showed the generic fallback for all
  failures including actionable 400 responses (e.g. "profile needs more data").
- Removed `(profile as any).harmonized_cv_url` cast — field is now typed on
  `CandidateProfile`.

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
