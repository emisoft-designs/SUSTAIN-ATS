"use client"

import { useContext } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { authService } from "@/services/auth.service"
import { AUTH_CONTEXT, QUERY_KEYS, STALE_TIMES } from "@/constants"
import type { AuthContextValue, AuthUser, UserPreference, UserPreferenceUpdatePayload } from "@/types/auth.types"

// ─────────────────────────────────────────────────────────────────────────────
// Auth context consumer
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Consume the auth context provided by AuthProvider.
 * Exposes: user, isAuthenticated, isLoading, login, logout, register.
 * Must be called inside a component tree wrapped by <AuthProvider>.
 */
export function useAuth(): AuthContextValue {
    const ctx = useContext(AUTH_CONTEXT)
    if (!ctx) throw new Error("useAuth must be used within <AuthProvider>")
    return ctx
}

// ─────────────────────────────────────────────────────────────────────────────
// Queries
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetch the authenticated user's account.
 * Disabled automatically when no access token is present so we never fire a
 * 401 request on a guest page.
 */
export function useMe(includeProfile = false) {
    return useQuery({
        queryKey:  includeProfile ? [...QUERY_KEYS.me, "profile"] : QUERY_KEYS.me,
        queryFn:   () => authService.getMe(includeProfile),
        enabled:   authService.isAuthenticated(),
        staleTime: STALE_TIMES.MEDIUM,
        retry:     false,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutations
// ─────────────────────────────────────────────────────────────────────────────

/** Update the current user's own profile fields. Immediately seeds the cache. */
export function useUpdateMe() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data: Parameters<typeof authService.updateMe>[0]) =>
            authService.updateMe(data),
        onSuccess: (updated: AuthUser) => {
            queryClient.setQueryData(QUERY_KEYS.me, updated)
        },
    })
}

/**
 * Soft-delete the current user's own account (30-day grace period).
 * Invalidates `me` so the UI can reflect `is_pending_deletion: true`.
 */
export function useDeleteMe() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: () => authService.deleteMe(),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me })
        },
    })
}

/** Cancel a pending self-deletion within the 30-day grace window. */
export function useCancelDeleteMe() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: () => authService.cancelDeleteMe(),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.me })
        },
    })
}

/** Trigger a password-reset email for any address (unauthenticated). */
export function useResetPassword() {
    return useMutation({
        mutationFn: (credential: Parameters<typeof authService.resetPassword>[0]) =>
            authService.resetPassword(credential),
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// User Preferences
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetch the authenticated user's personalisation preferences.
 * The server auto-creates the row with role-appropriate defaults on first access.
 * Only enabled when the user is authenticated.
 */
export function useMyPreferences() {
    return useQuery({
        queryKey:  QUERY_KEYS.myPreferences,
        queryFn:   () => authService.getMyPreferences(),
        enabled:   authService.isAuthenticated(),
        staleTime: STALE_TIMES.LONG,
    })
}

/**
 * Partial-update the user's preferences.
 * Immediately updates the cache on success (no refetch needed).
 * JSON fields (privacy_settings, job_alert_preferences, dashboard_layout)
 * are deep-merged on the server — omitted keys are preserved.
 */
export function useUpdateMyPreferences() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data: UserPreferenceUpdatePayload) =>
            authService.updateMyPreferences(data),
        onSuccess: (updated: UserPreference) => {
            queryClient.setQueryData(QUERY_KEYS.myPreferences, updated)
        },
    })
}
