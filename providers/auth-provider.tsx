"use client"

/**
 * AuthProvider — React Query-backed session management
 *
 * Architecture decisions:
 *
 * 1. SESSION via useQuery
 *    The /me endpoint is treated as a normal server-state query.
 *    This gives us stale-while-revalidate, background refresh, and
 *    a single cache entry that any component can subscribe to.
 *
 * 2. GATE via `enabled: authService.isAuthenticated()`
 *    The query is skipped entirely when no token exists, preventing
 *    a guaranteed-401 round-trip on unauthenticated pages.
 *
 * 3. LOGIN via useMutation
 *    On success: tokens are stored via apiClient helpers, the /me
 *    cache is seeded with setQueryData (no extra round-trip), and the
 *    user is redirected to their role dashboard.
 *
 * 4. LOGOUT via useMutation
 *    onSettled (not onSuccess) guarantees cleanup even when the server
 *    returns an error. Tokens are cleared, then queryClient.clear()
 *    removes ALL cached data to prevent cross-session data leakage.
 *
 * 5. REGISTER via useMutation
 *    After successful registration the user is redirected to /sign-in.
 *    Tokens are NOT stored — the backend returns them but the user must
 *    sign in explicitly so the email verification flow can complete.
 *
 * 6. isLoading derivation
 *    `status === "pending" && isFetching` correctly equals true only
 *    during an active first fetch, and false when `enabled` is false
 *    (no token present) — avoiding a permanent loading spinner on
 *    unauthenticated routes.
 *
 * Provider ordering requirement:
 *    <QueryProvider>         ← must be the outer wrapper
 *      <AuthProvider>        ← uses useQueryClient() internally
 */

import { useCallback, ReactNode } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { authService } from "@/services/auth.service"
import apiClient from "@/lib/api-client"
import { AUTH_CONTEXT as AuthContext, QUERY_KEYS, STALE_TIMES } from "@/constants"
import type { AuthResponse, AuthUser, RegisterCredentials } from "@/types/auth.types"

export function AuthProvider({ children }: { children: ReactNode }) {
    const router      = useRouter()
    const queryClient = useQueryClient()

    // ── Session query ───────────────────────────────────────────────────────
    // Only enabled when a token is already in localStorage.
    // On SSR: authService.isAuthenticated() returns false (window guard) →
    // query is disabled → no hydration mismatch.

    const {
        data:       user    = null,
        status,
        isFetching,
    } = useQuery<AuthUser | null>({
        queryKey:  QUERY_KEYS.me,
        queryFn:   () => authService.getMe(),
        enabled:   authService.isAuthenticated(),
        staleTime: STALE_TIMES.MEDIUM,
        retry:     false,
    })

    // True only while an active first fetch is in-flight.
    // False immediately for guests (enabled = false → isFetching = false).
    const isLoading = status === "pending" && isFetching

    // ── Login ───────────────────────────────────────────────────────────────
    const loginMutation = useMutation({
        mutationFn: ({ email, password }: { email: string; password: string }) =>
            authService.login({ email, password }),

        onSuccess: (data: AuthResponse) => {
            // 1. Persist tokens so the request interceptor can attach them.
            //    Backend returns flat shape: { access_token, refresh_token, user, ... }
            apiClient.setAccessToken(data.access_token)
            apiClient.setRefreshToken(data.refresh_token)

            // 2. Persist user to localStorage for fast session restore on next load.
            authService.storeUser(data.user)

            // 3. Write role + ID cookies so /dashboard/route.ts can redirect
            //    server-side without needing to decode the JWT.
            apiClient.setUserRole(data.user.role)
            apiClient.setUserId(data.user.id)

            // 4. Seed the React Query cache — avoids a redundant /me request.
            queryClient.setQueryData<AuthUser>(QUERY_KEYS.me, data.user)

            // 5. Notify user.
            toast.success(`Welcome back, ${data.user.first_name}!`)

            // 6. Route through /dashboard — the server-side route handler reads
            //    the user_role + user_id cookies and issues a 307 to the correct
            //    role-scoped URL (e.g. /candidate/{id}/ or /recruiter/{id}/).
            //    This avoids duplicating the ID-scoped URL-building logic here.
            router.push("/dashboard")
        },
    })

    // ── Logout ──────────────────────────────────────────────────────────────
    const logoutMutation = useMutation({
        mutationFn: () => authService.logout(),

        // onSettled fires on both success AND error — ensures cleanup is always
        // performed even if the server-side logout call fails (e.g. network error).
        onSettled: () => {
            apiClient.clearTokens()
            // Wipe the entire cache to prevent cross-session data leakage.
            queryClient.clear()
            toast.success("You've been signed out.")
            router.push("/sign-in")
        },
    })

    // ── Register ────────────────────────────────────────────────────────────
    const registerMutation = useMutation({
        mutationFn: (data: RegisterCredentials) => authService.register(data),

        onSuccess: () => {
            // Do NOT store tokens — user must verify email then sign in explicitly.
            router.push("/sign-in")
        },
    })

    // ── Stable callbacks ────────────────────────────────────────────────────
    // useMutation returns stable mutateAsync references in TanStack Query v5,
    // so we can safely reference them in useCallback deps.

    // Return type is explicitly `Promise<void>` to match AuthContextValue.
    // Navigation and cache seeding are handled in onSuccess — callers don't
    // need the raw AuthResponse back.
    const login = useCallback(
        async (email: string, password: string): Promise<void> => {
            await loginMutation.mutateAsync({ email, password })
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [loginMutation.mutateAsync]
    )

    const logout = useCallback(
        async (): Promise<void> => {
            await logoutMutation.mutateAsync()
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [logoutMutation.mutateAsync]
    )

    const register = useCallback(
        async (data: RegisterCredentials): Promise<void> => {
            await registerMutation.mutateAsync(data)
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [registerMutation.mutateAsync]
    )

    return (
        <AuthContext.Provider
            value={{
                user:            user ?? null,
                isLoading,
                isAuthenticated: !!user,
                login,
                logout,
                register,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}
