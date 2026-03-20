// proxy.ts
/**
 * Next.js 16 Edge Proxy — route protection
 *
 * Runs on every request before a page renders.
 * Uses the httpOnly `access_token` cookie written by the backend on login/refresh
 * to decide whether to allow or redirect.
 *
 * Two-layer protection strategy:
 *   1. proxy.ts (here) — edge: cookie check, zero JS bundle cost
 *   2. AuthGuard component  — client: localStorage fallback + React redirect
 *
 * Why cookie-based?
 *   The backend sets `Set-Cookie: access_token=<jwt>; HttpOnly; ...` on every
 *   successful login / token refresh.  The proxy runs on the edge before the
 *   browser executes any JavaScript, so it cannot read localStorage — the httpOnly
 *   cookie is the only signal available here.
 *
 * Limitations:
 *   • Cookie expiry is not validated here (token may be expired but still present).
 *     The ApiClient's 401 interceptor handles expired tokens and triggers refresh.
 *   • If a user clears cookies but retains localStorage tokens, the proxy will
 *     redirect them to /sign-in even though the client could still authenticate.
 *     The AuthGuard client component handles this edge case gracefully.
 */



import { NextResponse } from "next/server"

const ACCESS_TOKEN_COOKIE =
  process.env.ACCESS_TOKEN_COOKIE_NAME ?? "access_token"

export function proxy(request: Request) {
  const url = new URL(request.url)
  const { pathname } = url

  const cookieHeader = request.headers.get("cookie") || ""
  const accessToken = cookieHeader
    .split("; ")
    .find(c => c.startsWith(`${ACCESS_TOKEN_COOKIE}=`))
    ?.split("=")[1]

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

  if (isProtected && !accessToken) {
    const signInUrl = new URL("/sign-in", request.url)
    signInUrl.searchParams.set("from", pathname)
    return NextResponse.redirect(signInUrl)
  }

  if (isAuthPage && accessToken) {
    return NextResponse.redirect(new URL("/dashboard", request.url))
  }

  return NextResponse.next()
}
