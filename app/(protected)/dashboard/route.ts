/**
 * /dashboard — server-side role + ID redirect
 *
 * Landing point for two scenarios:
 *   1. proxy.ts redirects an authenticated user away from /sign-in or /sign-up
 *      (the edge proxy can only check cookie presence — it cannot decode the
 *      JWT for role or ID, so it lands here instead).
 *   2. Any direct navigation to /dashboard (bookmarked, typed manually, etc.)
 *
 * The handler reads two cookies written by the API client after login:
 *   `user_role` — written by apiClient.setUserRole(role)
 *   `user_id`   — written by apiClient.setUserId(id)
 *
 * Both are Max-Age=7 days cookies so they persist across page reloads and
 * browser restarts for the same duration as the session.  They are erased
 * on logout via apiClient.clearTokens().  No localStorage is involved —
 * routing cookies are written directly as document.cookie entries.
 *
 * Cookie lifecycle:
 *   Login        → setUserRole(role) + setUserId(id)  → writes both cookies
 *   Page reload  → cookies persist via Max-Age (no restore step needed)
 *   Logout       → clearTokens()                      → erases both cookies
 *
 * URL patterns (all roles are ID-scoped):
 *   /candidate/{user_id}/  /recruiter/{user_id}/  /interviewer/{user_id}/
 *   /admin/{user_id}/      /board/{user_id}/
 *
 * Fallback behaviour:
 *   - Unknown or missing role                    → /sign-in
 *   - Candidate role but user_id cookie missing  → /sign-in
 *     (forces re-login so both cookies are re-written together cleanly)
 */

import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

// Roles whose dashboards embed the user ID in the URL path.
// All other roles use a flat prefix with no ID segment.
// Keep in sync with: auth-guard.tsx, app-sidebar.tsx, ROLE_REDIRECT_MAP.
// All roles now embed the user ID in the URL path — board included.
// Keep in sync with: auth-guard.tsx, app-sidebar.tsx, global-search.tsx, ROLE_REDIRECT_MAP.
const ID_SCOPED_ROLES = new Set<string>(["candidate", "recruiter", "interviewer", "admin", "super_admin", "board"])

// Base path per role (no trailing slash — it is added after /{id}/ below).
const ROLE_BASE: Record<string, string> = {
  candidate:   "/candidate",
  recruiter:   "/recruiter",
  interviewer: "/interviewer",
  admin:       "/admin",
  super_admin: "/admin",
  board:       "/board",
}

export function GET(request: NextRequest) {
  const role   = request.cookies.get("user_role")?.value
  const userId = request.cookies.get("user_id")?.value

  // Unknown or absent role — send to sign-in so AuthGuard can re-evaluate
  if (!role || !ROLE_BASE[role]) {
    return NextResponse.redirect(new URL("/sign-in", request.url))
  }

  let destination: string

  if (ID_SCOPED_ROLES.has(role)) {
    // ID cookie must be present for ID-scoped roles.
    // If it is missing (e.g. partial logout, stale session, cookie cleared by
    // browser policy), force a full re-login rather than redirecting to a URL
    // with a missing or undefined ID segment.
    if (!userId) {
      return NextResponse.redirect(new URL("/sign-in", request.url))
    }
    destination = `${ROLE_BASE[role]}/${userId}/`
  } else {
    destination = ROLE_BASE[role]
  }

  // 307 Temporary Redirect — preserves the HTTP method (GET stays GET).
  // Do not use 301/302 — browsers cache permanent redirects and the destination
  // changes whenever the user logs in as a different role or different account.
  return NextResponse.redirect(new URL(destination, request.url), { status: 307 })
}