// client/components/auth/auth-guard.tsx

"use client"

/**
 * AuthGuard — client-side session gate for protected layouts.
 *
 * Renders null (blank) on the first paint if no token is present, then
 * immediately triggers a redirect to /sign-in.  This gives a fast,
 * flicker-free experience and works alongside the edge-level middleware.ts
 * which does the same check via the httpOnly cookie set by the backend.
 *
 * Two-layer protection:
 *   1. middleware.ts — edge: checks httpOnly `access_token` cookie (fast)
 *   2. AuthGuard     — client: checks localStorage token (fallback / SSR-safe)
 *
 * Role enforcement:
 *   If an authenticated user navigates to another role's section (e.g. a
 *   candidate visiting /recruiter/*), they are redirected to their own
 *   role dashboard.  Post-login routing is handled by AuthProvider.onSuccess.
 */

import { useEffect, useState } from "react"
import { useRouter, usePathname } from "next/navigation"
import { ROLE_ROUTES } from "@/constants"
import { useAuth } from "@/hooks"
import { PageSpinner } from "@/components/ui/spinner"

export function AuthGuard({ children }: { children: React.ReactNode }) {
    const router   = useRouter()
    const pathname = usePathname()
    const { user, isAuthenticated, isLoading } = useAuth()

    // `mounted` starts false on both server and client, making the initial
    // render identical on both sides (always the spinner placeholder).
    // Once the component mounts in the browser, it flips to true and the
    // real auth logic runs — eliminating the SSR/hydration mismatch caused
    // by `authService.isAuthenticated()` returning false on the server
    // (window guard) while returning true on the client (localStorage).
    const [mounted, setMounted] = useState(false)

    useEffect(() => {
        setMounted(true)
    }, [])

    useEffect(() => {
        // Wait until mounted and the session query has settled.
        if (!mounted || isLoading) return

        if (!isAuthenticated) {
            router.replace("/sign-in")
            return
        }

        // Cross-role guard: redirect the user if they are in another role's section.
        // e.g. a "candidate" visiting /recruiter/* is sent to /candidate/{id}/.
        // ID-scoped roles embed the user ID in the URL path.
        const ID_SCOPED_ROLES = new Set(["candidate", "recruiter", "interviewer", "admin", "super_admin", "board"])
        const dashboardRoute = ID_SCOPED_ROLES.has(user!.role)
            ? `/${user!.role}/${user!.id}/`
            : (ROLE_ROUTES[user!.role] ?? "/sign-in")
        const rolePrefix = "/" + user!.role  // e.g. "/candidate", "/recruiter"
        if (!pathname.startsWith(rolePrefix)) {
            router.replace(dashboardRoute)
        }
    }, [mounted, router, isAuthenticated, isLoading, pathname, user])

    // Render a consistent placeholder until the client has mounted and the
    // session state is known. This is the same element rendered by the server,
    // so React hydrates without a mismatch.
    if (!mounted || isLoading) {
        return <PageSpinner />
    }

    // if (!isAuthenticated) {
    //     return null
    // }

    return <>{children}</>
}
