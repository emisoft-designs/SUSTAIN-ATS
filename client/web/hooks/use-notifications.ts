"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { notificationsService } from "@/services/notifications.service"
import { QUERY_KEYS, POLL_INTERVALS, STALE_TIMES } from "@/constants"
import type {
    NotificationFilters,
    NotificationPreferencesUpdatePayload,
    PushSubscriptionPayload,
    NotificationTemplatePayload,
    BroadcastByRolePayload,
    BroadcastByUsersPayload,
    Notification,
} from "@/services/notifications.service"

// ─────────────────────────────────────────────────────────────────────────────
// Inbox
// ─────────────────────────────────────────────────────────────────────────────

export function useNotifications(params?: NotificationFilters) {
    return useQuery({
        queryKey:        QUERY_KEYS.notifications.list(params as Record<string, unknown>),
        queryFn:         () => notificationsService.listNotifications(params),
        staleTime:       STALE_TIMES.SHORT,
        placeholderData: keepPreviousData,
    })
}

/** Fetch a single notification — automatically marks it as read on the server. */
export function useNotification(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.notifications.detail(id),
        queryFn:   () => notificationsService.getNotification(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

/**
 * Poll the unread badge count every 30 s.
 * Used by the notification bell in the top nav.
 */
export function useUnreadNotificationCount() {
    return useQuery({
        queryKey:        QUERY_KEYS.notifications.unreadCount(),
        queryFn:         () => notificationsService.getUnreadCount(),
        staleTime:       STALE_TIMES.SHORT,
        refetchInterval: POLL_INTERVALS.NOTIFICATIONS,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Mark-read mutations (with optimistic unread count update)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Bulk mark as read.
 * Optimistically decrements the unread count before the server responds so the
 * bell badge clears immediately; rolls back on failure.
 */
export function useMarkNotificationsRead() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (payload: { mark_all?: boolean; notification_ids?: string[] }) =>
            notificationsService.markRead(payload),

        onMutate: async (payload) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.notifications.unreadCount() })

            const previousCount = queryClient.getQueryData<{ count: number }>(
                QUERY_KEYS.notifications.unreadCount()
            )

            queryClient.setQueryData<{ count: number }>(
                QUERY_KEYS.notifications.unreadCount(),
                (old) => {
                    if (!old) return old
                    if (payload.mark_all) return { count: 0 }
                    return { count: Math.max(0, old.count - (payload.notification_ids?.length ?? 0)) }
                }
            )

            return { previousCount }
        },

        onError: (_err, _vars, context) => {
            if (context?.previousCount !== undefined) {
                queryClient.setQueryData(
                    QUERY_KEYS.notifications.unreadCount(),
                    context.previousCount
                )
            }
        },

        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.all })
        },
    })
}

/** Mark a single notification as read (optimistically clears the unread dot). */
export function useMarkSingleNotificationRead() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: string) => notificationsService.markSingleRead(id),

        onMutate: async (id) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.notifications.unreadCount() })

            const previousCount = queryClient.getQueryData<{ count: number }>(
                QUERY_KEYS.notifications.unreadCount()
            )

            // Flip read flag on any cached notification detail.
            queryClient.setQueryData<Notification>(QUERY_KEYS.notifications.detail(id), (old) =>
                old ? { ...old, read: true } : old!
            )

            queryClient.setQueryData<{ count: number }>(
                QUERY_KEYS.notifications.unreadCount(),
                (old) => old ? { count: Math.max(0, old.count - 1) } : old
            )

            return { previousCount }
        },

        onError: (_err, id, context) => {
            if (context?.previousCount !== undefined) {
                queryClient.setQueryData(
                    QUERY_KEYS.notifications.unreadCount(),
                    context.previousCount
                )
            }
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.detail(id) })
        },

        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.all })
        },
    })
}

/** Delete all read notifications for the current user. */
export function useClearReadNotifications() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: () => notificationsService.clearRead(),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.all })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Preferences
// ─────────────────────────────────────────────────────────────────────────────

export function useNotificationPreferences() {
    return useQuery({
        queryKey:  QUERY_KEYS.notifications.preferences(),
        queryFn:   () => notificationsService.getPreferences(),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useUpdateNotificationPreferences() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: NotificationPreferencesUpdatePayload) =>
            notificationsService.updatePreferences(data),
        onSuccess: (response) => {
            queryClient.setQueryData(QUERY_KEYS.notifications.preferences(), response.data)
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Push Subscriptions
// ─────────────────────────────────────────────────────────────────────────────

export function usePushSubscriptions() {
    return useQuery({
        queryKey:  QUERY_KEYS.notifications.pushSubs(),
        queryFn:   () => notificationsService.listPushSubscriptions(),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useRegisterPushSubscription() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: PushSubscriptionPayload) =>
            notificationsService.registerPushSubscription(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.pushSubs() })
        },
    })
}

export function useDeletePushSubscription() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => notificationsService.deletePushSubscription(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.pushSubs() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Notification Templates (admin)
// ─────────────────────────────────────────────────────────────────────────────

export function useNotificationTemplates() {
    return useQuery({
        queryKey:  QUERY_KEYS.notifications.templates(),
        queryFn:   () => notificationsService.listTemplates(),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useNotificationTemplate(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.notifications.template(id),
        queryFn:   () => notificationsService.getTemplate(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

export function useCreateNotificationTemplate() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: NotificationTemplatePayload) =>
            notificationsService.createTemplate(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.templates() })
        },
    })
}

export function useUpdateNotificationTemplate() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<NotificationTemplatePayload> }) =>
            notificationsService.updateTemplate(id, data),
        onSuccess: (_updated, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.template(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.templates() })
        },
    })
}

export function useDeleteNotificationTemplate() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => notificationsService.deleteTemplate(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.notifications.template(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.templates() })
        },
    })
}

/** Broadcast a notification to all users of a role or to specific user IDs. */
export function useBroadcastNotification() {
    return useMutation({
        mutationFn: (payload: BroadcastByRolePayload | BroadcastByUsersPayload) =>
            notificationsService.broadcast(payload),
    })
}
