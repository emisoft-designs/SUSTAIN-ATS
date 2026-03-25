// client/components/auth/auth-guard.tsx

"use client"

/**
 * AuthGuard — client-side session gate for protected layouts.
 *
 * Renders a spinner on the first paint while the session state is loading,
 * then redirects to /sign-in if no authenticated user is found.
 *
 * Two-layer protection:
 *   1. proxy.ts   — edge: checks the non-httpOnly `user_role` cookie (fast,
 *                   zero JS cost).  JWT never exposed to JS.
 *   2. AuthGuard  — client: waits for the React Query /me result (SSR-safe,
 *                   handles expired tokens via the 401 refresh interceptor).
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
    // (window guard) while returning true on the client (cookie check).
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
        //
        // IMPORTANT: super_admin uses the /admin prefix — not /super_admin.
        // Keep in sync with dashboard/route.ts ROLE_BASE.
        const ROLE_PATH: Record<string, string> = {
            candidate:   "/candidate",
            recruiter:   "/recruiter",
            interviewer: "/interviewer",
            admin:       "/admin",
            super_admin: "/admin",
            board:       "/board",
        }
        const rolePrefix    = ROLE_PATH[user!.role] ?? `/${user!.role}`
        const dashboardRoute = `${rolePrefix}/${user!.id}/`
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
