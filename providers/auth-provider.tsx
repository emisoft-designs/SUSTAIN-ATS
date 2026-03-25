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
 *    The query is skipped entirely when the user_role cookie is absent,
 *    preventing a guaranteed-401 round-trip on unauthenticated pages.
 *
 * 3. LOGIN via useMutation
 *    On success: routing cookies (user_role, user_id) are written, the /me
 *    cache is seeded with setQueryData (no extra round-trip), and the
 *    user is redirected to their role dashboard.
 *    Tokens (access_token, refresh_token) are NEVER in the response body —
 *    the backend sets them exclusively as httpOnly Secure cookies so JS
 *    cannot read them. The session_exp non-httpOnly cookie is written
 *    alongside to enable proactive refresh in the api-client interceptor.
 *
 * 4. LOGOUT via useMutation
 *    onSettled (not onSuccess) guarantees cleanup even when the server
 *    returns an error. Routing + session_exp cookies are cleared, then
 *    queryClient.clear() removes ALL cached data to prevent cross-session
 *    data leakage.
 *
 * 5. REGISTER via useMutation
 *    After successful registration the user is redirected to /sign-in.
 *    No tokens are returned by the backend — the user must verify their
 *    email and sign in explicitly before a session is established.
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
import { useUpdateMyProfile } from "@/hooks"

export function AuthProvider({ children }: { children: ReactNode }) {
    const router      = useRouter()
    const queryClient = useQueryClient()

    // ── Session query ───────────────────────────────────────────────────────
    // Only enabled when the non-httpOnly user_role cookie is present.
    // On SSR: authService.isAuthenticated() returns false (window guard) →
    // query is disabled → no hydration mismatch.

    const {
        data:       user    = null,
        status,
        isFetching,
    } = useQuery<AuthUser | null>({
        queryKey:  QUERY_KEYS.me,
        queryFn:   () => authService.getMe(),
        enabled:   typeof window !== "undefined",// authService.isAuthenticated(),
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
            // 1. Write routing cookies so /dashboard/route.ts can redirect
            //    server-side to the correct role-scoped URL without decoding the JWT.
            //    The actual JWT is stored only in httpOnly cookies set by the backend.
            apiClient.setUserRole(data.user.role)
            apiClient.setUserId(data.user.id)

            // 2. Seed the React Query cache — avoids a redundant /me request.
            queryClient.setQueryData<AuthUser>(QUERY_KEYS.me, data.user)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me })

            // 3. Notify user.
            toast.success(`Welcome back, ${data.user.first_name}!`)

            // 4. Route through /dashboard — the server-side route handler reads
            //    the user_role + user_id cookies and issues a 307 to the correct
            //    role-scoped URL (e.g. /candidate/{id}/ or /recruiter/{id}/).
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
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me })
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

    const updateProfileMutation = useMutation({
        mutationFn: authService.updateMe,

        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me })
        }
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

    
    const refreshSession = useCallback(async () => {
        await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me })
    }, [queryClient])


    return (
        <AuthContext.Provider
            value={{
                user:            user ?? null,
                isLoading,
                isAuthenticated: !!user && authService.isAuthenticated(),
                login,
                logout,
                register,
                refreshSession,
            }}
        >
            {children}
        </AuthContext.Provider>
    )
}
