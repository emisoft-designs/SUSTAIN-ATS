// proxy.ts
/**
 * Next.js 16 Edge Proxy — route protection
 *
 * Runs on every request before a page renders.
 * Uses the non-httpOnly `user_role` cookie as the session indicator.
 *
 * Why user_role and not the httpOnly access_token?
 *   The backend sets the JWT as an httpOnly cookie scoped to the backend
 *   domain (e.g. api.example.com).  The proxy runs at the frontend origin
 *   (e.g. app.example.com) and only receives cookies for that origin.
 *   `user_role` is a non-httpOnly routing cookie written by the frontend JS
 *   (apiClient.setUserRole) after login and erased on logout — it is not a
 *   secret, just a presence signal.  The actual JWT never leaves httpOnly
 *   storage; withCredentials on Axios sends it directly to the backend.
 *
 * Two-layer protection:
 *   1. proxy.ts (here) — edge: cookie presence check, zero JS bundle cost
 *   2. AuthGuard       — client: React Query /me check + role-based redirect
 *
 * Limitations:
 *   • user_role is not cryptographically verified here — the backend verifies
 *     the JWT on every authenticated API call.  If the JWT has expired and
 *     refresh fails, the 401 interceptor in api-client.ts clears the cookie
 *     and redirects to /sign-in.
 */

import { NextResponse } from "next/server"

// Non-httpOnly routing cookie written by apiClient.setUserRole() on login
// and erased by apiClient.clearTokens() on logout.
const SESSION_INDICATOR_COOKIE = "user_role"

export function proxy(request: Request) {
  const url = new URL(request.url)
  const { pathname } = url

  const cookieHeader = request.headers.get("cookie") || ""
  const sessionActive = cookieHeader
    .split("; ")
    .some((c) => c.startsWith(`${SESSION_INDICATOR_COOKIE}=`))

  const isPublic = ["/", "/jobs", "/sign-in", "/sign-up"].some((p) =>
    p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(p + "/")
  )

  if (isPublic) return NextResponse.next()

  const isProtected = [
    "/candidate",
    "/recruiter",
    "/interviewer",
    "/admin",
    "/board",
    "/dashboard",
  ].some((p) => pathname.startsWith(p))

  const isAuthPage = ["/sign-in", "/sign-up"].some((p) =>
    pathname.startsWith(p)
  )

  if (isProtected && !sessionActive) {
    const signInUrl = new URL("/sign-in", request.url)
    signInUrl.searchParams.set("from", pathname)
    return NextResponse.redirect(signInUrl)
  }

  if (isAuthPage && sessionActive) {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  return NextResponse.next()
}
