/**
 * /dashboard — server-side role redirect
 *
 * This route handler is the landing point for two scenarios:
 *   1. proxy.ts redirects an authenticated user away from /sign-in or /sign-up
 *      (proxy cannot decode the JWT for role, so it lands here instead).
 *   2. Any direct navigation to /dashboard (bookmarked, typed manually, etc.)
 *
 * The handler reads the `user_role` cookie (written by apiClient.setUserRole()
 * after login and synced from localStorage on every page load) and immediately
 * issues a 307 to the correct role dashboard — no React component, no round-trip.
 *
 * Cookie chain:
 *   Login        → apiClient.setUserRole(role) → writes `user_role` cookie
 *   Page reload  → apiClient.syncCookies()     → restores `user_role` from localStorage
 *   Logout       → apiClient.clearTokens()     → erases `user_role` cookie
 *
 * Fallback: if the role cookie is absent or unrecognised, redirect to /sign-in
 * so AuthGuard on the next page can re-evaluate from localStorage.
 */

import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

const ROLE_ROUTES: Record<string, string> = {
    candidate:   "/candidate/",
    recruiter:   "/recruiter/",
    interviewer: "/interviewer/",
    admin:       "/admin/",
    super_admin: "/admin/",
    board:       "/board/",
}

export function GET(request: NextRequest) {
    const role        = request.cookies.get("user_role")?.value
    const destination = (role && ROLE_ROUTES[role]) ?? "/sign-in"
    return NextResponse.redirect(new URL(destination, request.url))
}
