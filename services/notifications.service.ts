// client/services/notifications.service.ts
import apiClient from "../lib/api-client"
import { PaginatedResponse } from "@/types/common.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET    /api/v1/notifications/                         inbox (paginated)
// GET    /api/v1/notifications/{id}/                    retrieve (auto-marks read)
// GET    /api/v1/notifications/unread-count/            badge count
// POST   /api/v1/notifications/mark-read/               bulk mark read
// POST   /api/v1/notifications/{id}/read/               single mark read
// DELETE /api/v1/notifications/clear-read/              delete all read
// GET    /api/v1/notifications/preferences/             get preferences
// PATCH  /api/v1/notifications/preferences/             update preferences
// GET    /api/v1/notifications/push-subscriptions/      list subscriptions
// POST   /api/v1/notifications/push-subscriptions/      register subscription
// DELETE /api/v1/notifications/push-subscriptions/{id}/ deactivate
// GET|POST   /api/v1/notifications/templates/           admin templates
// GET|PUT|PATCH|DELETE /api/v1/notifications/templates/{id}/
// GET    /api/v1/notifications/templates/active/        active templates (lite)
// POST   /api/v1/notifications/templates/broadcast/     broadcast to role/users

export type NotificationPriority = "low" | "normal" | "high" | "urgent"

export interface Notification {
    id: string
    notification_type: string
    title: string
    message: string
    priority: NotificationPriority
    read: boolean
    read_at: string | null
    created_at: string
    data: Record<string, unknown>
}

export interface NotificationFilters {
    type?: string
    read?: boolean
    priority?: NotificationPriority
    page?: number
}

export interface NotificationPreferences {
    id: string
    user: string
    email_enabled: boolean
    push_enabled: boolean
    in_app_enabled: boolean
    quiet_hours_start: string | null
    quiet_hours_end: string | null
    muted_types: string[]
}

export interface NotificationPreferencesUpdatePayload {
    email_enabled?: boolean
    push_enabled?: boolean
    in_app_enabled?: boolean
    quiet_hours_start?: string | null
    quiet_hours_end?: string | null
    muted_types?: string[]
}

export interface PushSubscription {
    id: string
    endpoint: string
    is_active: boolean
    user_agent: string
    created_at: string
}

export interface PushSubscriptionPayload {
    endpoint: string
    p256dh: string
    auth: string
}

export interface NotificationTemplate {
    id: string
    name: string
    notification_type: string
    title_template: string
    message_template: string
    is_active: boolean
}

export interface NotificationTemplatePayload {
    name: string
    notification_type: string
    title_template: string
    message_template: string
    is_active?: boolean
}

export interface BroadcastByRolePayload {
    role: string
    notification_type: string
    title: string
    message: string
    priority?: NotificationPriority
}

export interface BroadcastByUsersPayload {
    user_ids: string[]
    notification_type: string
    title: string
    message: string
    priority?: NotificationPriority
}

export const notificationsService = {

    // ── Inbox ─────────────────────────────────────────────────────────────────

    async listNotifications(
        params?: NotificationFilters
    ): Promise<PaginatedResponse<Notification>> {
        return apiClient.get("/notifications/", { params })
    },

    /** Retrieve a notification — automatically marks it as read. */
    async getNotification(id: string): Promise<Notification> {
        return apiClient.get(`/notifications/${id}/`)
    },

    async getUnreadCount(): Promise<{ count: number }> {
        return apiClient.get("/notifications/unread-count/")
    },

    /** Bulk mark read: pass mark_all=true or specific notification_ids. */
    async markRead(payload: {
        mark_all?: boolean
        notification_ids?: string[]
    }): Promise<{ message: string; data: { updated: number } }> {
        return apiClient.post("/notifications/mark-read/", payload)
    },

    async markSingleRead(
        id: string
    ): Promise<{ message: string; data: { id: string; read: boolean } }> {
        return apiClient.post(`/notifications/${id}/read/`)
    },

    /** Delete all read notifications for the current user. */
    async clearRead(): Promise<{ message: string; data: { deleted: number } }> {
        return apiClient.delete("/notifications/clear-read/")
    },

    // ── Preferences ───────────────────────────────────────────────────────────

    async getPreferences(): Promise<NotificationPreferences> {
        return apiClient.get("/notifications/preferences/")
    },

    async updatePreferences(
        data: NotificationPreferencesUpdatePayload
    ): Promise<{ message: string; data: NotificationPreferences }> {
        return apiClient.patch("/notifications/preferences/", data)
    },

    // ── Push subscriptions ────────────────────────────────────────────────────

    async listPushSubscriptions(): Promise<PushSubscription[]> {
        return apiClient.get("/notifications/push-subscriptions/")
    },

    async registerPushSubscription(
        data: PushSubscriptionPayload
    ): Promise<PushSubscription> {
        return apiClient.post("/notifications/push-subscriptions/", data)
    },

    /** Deactivate (soft-delete) a push subscription. */
    async deletePushSubscription(id: string): Promise<void> {
        return apiClient.delete(`/notifications/push-subscriptions/${id}/`)
    },

    // ── Notification templates (admin) ────────────────────────────────────────

    async listTemplates(): Promise<NotificationTemplate[]> {
        return apiClient.get("/notifications/templates/")
    },

    async getTemplate(id: string): Promise<NotificationTemplate> {
        return apiClient.get(`/notifications/templates/${id}/`)
    },

    async createTemplate(
        data: NotificationTemplatePayload
    ): Promise<NotificationTemplate> {
        return apiClient.post("/notifications/templates/", data)
    },

    async updateTemplate(
        id: string,
        data: Partial<NotificationTemplatePayload>
    ): Promise<NotificationTemplate> {
        return apiClient.patch(`/notifications/templates/${id}/`, data)
    },

    async deleteTemplate(id: string): Promise<void> {
        return apiClient.delete(`/notifications/templates/${id}/`)
    },

    /** List active templates only — for select dropdowns. */
    async listActiveTemplates(): Promise<Pick<NotificationTemplate, "id" | "name" | "notification_type">[]> {
        return apiClient.get("/notifications/templates/active/")
    },

    /** Broadcast a notification to all users of a role or to specific user IDs. */
    async broadcast(
        payload: BroadcastByRolePayload | BroadcastByUsersPayload
    ): Promise<{ message: string }> {
        return apiClient.post("/notifications/templates/broadcast/", payload)
    },
}
