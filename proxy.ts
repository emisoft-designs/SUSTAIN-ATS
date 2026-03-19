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



// import { NextResponse } from "next/server"
// import type { NextRequest } from "next/server"

// // Explicitly public paths — always pass through regardless of auth state.
// // These are the home page sections and the public jobs listing.
// const PUBLIC_PATHS = ["/", "/jobs", "/sign-in", "/sign-up"]

// // Paths that require an authenticated session.
// const PROTECTED_PREFIXES = [
//     "/candidate",
//     "/recruiter",
//     "/interviewer",
//     "/admin",
//     "/board",
//     "/dashboard",
// ]

// // Auth pages that authenticated users should not see.
// const AUTH_PREFIXES = ["/sign-in", "/sign-up"]

// // Cookie name written by the Django backend (default: "access_token").
// const ACCESS_TOKEN_COOKIE = process.env.ACCESS_TOKEN_COOKIE_NAME ?? "access_token"

// export function proxy(request: NextRequest) {
//     const { pathname } = request.nextUrl
//     const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value

//     // Public pages: always pass through — no auth check needed.
//     const isPublic = PUBLIC_PATHS.some((p) =>
//         p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(p + "/")
//     )
//     if (isPublic) return NextResponse.next()

//     const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p))
//     const isAuthPage  = AUTH_PREFIXES.some((p) => pathname.startsWith(p))

//     // Unauthenticated user hitting a protected page → send to sign-in.
//     if (isProtected && !accessToken) {
//         const signInUrl = new URL("/sign-in", request.url)
//         signInUrl.searchParams.set("from", pathname)
//         return NextResponse.redirect(signInUrl)
//     }

//     // Authenticated user hitting a sign-in/sign-up page → send to /dashboard.
//     // The /dashboard route is inside (protected) layout; AuthGuard resolves the
//     // exact role dashboard from the session (proxy cannot decode the JWT payload).
//     if (isAuthPage && accessToken) {
        
//         console.log('URL:', request.url)
//         return NextResponse.redirect(new URL("/dashboard", request.url))
//     }

//     return NextResponse.next()
// }

// export const config = {
//     // Run on all routes except Next.js internals and static assets.
//     matcher: ["/((?!_next/static|_next/image|favicon.ico|public/).*)"],
// }
