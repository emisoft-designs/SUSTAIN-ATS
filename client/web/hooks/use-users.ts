"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { authService } from "@/services/auth.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"
import type { AdminCreateUserRequest, AuthUser } from "@/types/auth.types"

// ─────────────────────────────────────────────────────────────────────────────
// Queries  (accounts API — /api/v1/accounts/users/)
// ─────────────────────────────────────────────────────────────────────────────

export function useUsers(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.users.list(params),
        queryFn:   () => authService.listUsers(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useUser(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.users.detail(id),
        queryFn:   () => authService.getUser(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutations
// ─────────────────────────────────────────────────────────────────────────────

/** Admin creates a pre-confirmed internal user (no email verification). */
export function useAdminCreateUser() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data: AdminCreateUserRequest) => authService.adminCreateUser(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.all })
        },
    })
}

export function useUpdateUser() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<AuthUser> }) =>
            authService.updateUser(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.users.detail(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.all })
        },
    })
}

/** Admin schedules a 30-day soft-deletion for a user. */
export function useAdminSoftDeleteUser() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: string) => authService.adminSoftDeleteUser(id),
        onSuccess: (_data, id) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.all })
        },
    })
}

/** Admin cancels a pending soft-deletion for a user. */
export function useAdminCancelDeletion() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: string) => authService.adminCancelDeletion(id),
        onSuccess: (_data, id) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.detail(id) })
        },
    })
}

/** Super-admin hard-deletes a user from Django + Supabase (irreversible). */
export function useAdminHardDeleteUser() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: string) => authService.adminHardDeleteUser(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.users.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.users.all })
        },
    })
}
