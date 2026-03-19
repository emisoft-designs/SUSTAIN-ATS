// client/services/admin.service.ts
import apiClient from "../lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import { AuthUser } from "@/types/auth.types"
import { JobPost } from "@/types/jobs.types"
import { Application } from "@/types/applications.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET|PUT|PATCH   /api/v1/admin/users/{id}/
// DELETE          /api/v1/admin/users/{id}/               (super_admin)
// POST            /api/v1/admin/users/create-user/
// POST            /api/v1/admin/users/{id}/suspend/
// POST            /api/v1/admin/users/{id}/activate/
// POST            /api/v1/admin/users/{id}/change-role/
// POST            /api/v1/admin/users/{id}/send-email/
// POST            /api/v1/admin/users/{id}/send-message/
// GET             /api/v1/admin/users/{id}/notes/
// GET|POST        /api/v1/admin/email-templates/
// GET             /api/v1/admin/email-templates/active/
// GET|PUT|PATCH|DELETE /api/v1/admin/email-templates/{id}/
// POST            /api/v1/admin/email/send/
// POST            /api/v1/admin/email/bulk/
// GET             /api/v1/admin/email-logs/
// GET             /api/v1/admin/email-logs/{id}/
// GET             /api/v1/admin/chat/
// POST            /api/v1/admin/chat/send/
// GET             /api/v1/admin/chat/received/
// GET             /api/v1/admin/chat/{id}/
// POST            /api/v1/admin/chat/{id}/mark-read/
// GET|POST        /api/v1/admin/notes/
// GET|PUT|PATCH|DELETE /api/v1/admin/notes/{id}/
// POST            /api/v1/admin/notes/{id}/pin/
// GET|POST        /api/v1/admin/system-config/
// GET|PUT|PATCH|DELETE /api/v1/admin/system-config/{id}/
// GET             /api/v1/admin/jobs/
// GET|PUT|PATCH|DELETE /api/v1/admin/jobs/{id}/
// POST            /api/v1/admin/jobs/{id}/publish/
// POST            /api/v1/admin/jobs/{id}/unpublish/
// GET             /api/v1/admin/applications/
// GET             /api/v1/admin/applications/{id}/

// ── Local types ───────────────────────────────────────────────────────────────

export interface AdminUserFilters {
    role?: string
    is_active?: boolean
    search?: string
    department?: string
    page?: number
}

export interface AdminCreateUserPayload {
    email: string
    password: string
    first_name: string
    last_name: string
    role: string
}

export interface ChangeRolePayload {
    role: string
    reason?: string
}

export interface SendEmailPayload {
    subject: string
    body: string
    template_id?: string
}

export interface SendMessagePayload {
    subject: string
    content: string
    priority?: "low" | "normal" | "high" | "urgent"
}

export interface EmailTemplate {
    id: string
    name: string
    subject: string
    body: string
    notification_type: string
    is_active: boolean
    created_at: string
    updated_at: string
}

export interface EmailTemplatePayload {
    name: string
    subject: string
    body: string
    notification_type: string
    is_active?: boolean
}

export interface SingleEmailPayload {
    recipient_id?: string
    recipient_email?: string
    subject: string
    body: string
    template_id?: string
}

export interface BulkEmailByRolePayload {
    role: string
    subject: string
    body: string
    template_id?: string
}

export interface BulkEmailByUsersPayload {
    user_ids: string[]
    subject: string
    body: string
    template_id?: string
}

export interface EmailLog {
    id: string
    sent_by: { id: string; email: string }
    recipient_email: string
    subject: string
    status: "queued" | "sent" | "failed" | "bounced"
    bulk_send_id: string | null
    created_at: string
}

export interface EmailLogFilters {
    status?: "queued" | "sent" | "failed" | "bounced"
    recipient_email?: string
    bulk_send_id?: string
    date_from?: string
    date_to?: string
    page?: number
}

export interface AdminChatMessage {
    id: string
    sender: { full_name: string }
    recipient: { full_name: string }
    subject: string
    content: string
    priority: "low" | "normal" | "high" | "urgent"
    read: boolean
    created_at: string
}

export interface AdminChatPayload {
    recipient_id: string
    subject: string
    content: string
    priority?: "low" | "normal" | "high" | "urgent"
}

export interface AdminNote {
    id: string
    author: { full_name: string }
    resource_type: string
    resource_id: string
    content: string
    is_pinned: boolean
    created_at: string
}

export interface AdminNotePayload {
    resource_type: string
    resource_id: string
    content: string
}

export interface AdminNoteFilters {
    resource_type?: string
    resource_id?: string
}

export interface SystemConfig {
    id: string
    key: string
    value: string
    description: string
    is_secret: boolean
    updated_by: { full_name: string }
    updated_at: string
}

export interface SystemConfigPayload {
    key: string
    value: string
    description?: string
    is_secret?: boolean
}

export interface AdminJobFilters {
    is_active?: boolean
    is_published?: boolean
    search?: string
    page?: number
}

export interface AdminApplicationFilters {
    stage?: string
    status?: string
    job_id?: string
    page?: number
}

export const adminService = {

    // ── User management ───────────────────────────────────────────────────────

    async listUsers(
        params?: AdminUserFilters
    ): Promise<PaginatedResponse<AuthUser>> {
        return apiClient.get("/admin/users/", { params })
    },

    async getUser(id: string): Promise<AuthUser> {
        return apiClient.get(`/admin/users/${id}/`)
    },

    async updateUser(id: string, data: Partial<AuthUser>): Promise<AuthUser> {
        return apiClient.patch(`/admin/users/${id}/`, data)
    },

    /** Hard-delete a user from Django and Supabase Auth (super_admin only). */
    async hardDeleteUser(id: string): Promise<void> {
        return apiClient.delete(`/admin/users/${id}/`)
    },

    /** Create an internal user account (pre-confirmed, no email verification). */
    async createUser(
        data: AdminCreateUserPayload
    ): Promise<{ user: AuthUser; message: string }> {
        return apiClient.post("/admin/users/create-user/", data)
    },

    async suspendUser(
        id: string
    ): Promise<{ message: string; data: { id: string; is_active: boolean } }> {
        return apiClient.post(`/admin/users/${id}/suspend/`)
    },

    async activateUser(
        id: string
    ): Promise<{ message: string; data: { id: string; is_active: boolean } }> {
        return apiClient.post(`/admin/users/${id}/activate/`)
    },

    async changeUserRole(
        id: string,
        payload: ChangeRolePayload
    ): Promise<{ message: string; data: { id: string; role: string } }> {
        return apiClient.post(`/admin/users/${id}/change-role/`, payload)
    },

    /** Send a targeted transactional email to a specific user. */
    async sendUserEmail(
        id: string,
        payload: SendEmailPayload
    ): Promise<{ message: string; data: { id: string; status: string } }> {
        return apiClient.post(`/admin/users/${id}/send-email/`, payload)
    },

    /** Send an in-app admin message to a specific user. */
    async sendUserMessage(
        id: string,
        payload: SendMessagePayload
    ): Promise<{ message: string; data: AdminChatMessage }> {
        return apiClient.post(`/admin/users/${id}/send-message/`, payload)
    },

    /** List admin notes attached to a specific user. */
    async getUserNotes(id: string): Promise<AdminNote[]> {
        return apiClient.get(`/admin/users/${id}/notes/`)
    },

    // ── Email templates ───────────────────────────────────────────────────────

    async listEmailTemplates(): Promise<EmailTemplate[]> {
        return apiClient.get("/admin/email-templates/")
    },

    async getEmailTemplate(id: string): Promise<EmailTemplate> {
        return apiClient.get(`/admin/email-templates/${id}/`)
    },

    async createEmailTemplate(data: EmailTemplatePayload): Promise<EmailTemplate> {
        return apiClient.post("/admin/email-templates/", data)
    },

    async updateEmailTemplate(
        id: string,
        data: Partial<EmailTemplatePayload>
    ): Promise<EmailTemplate> {
        return apiClient.patch(`/admin/email-templates/${id}/`, data)
    },

    async deleteEmailTemplate(id: string): Promise<void> {
        return apiClient.delete(`/admin/email-templates/${id}/`)
    },

    /** List only active templates for select dropdowns. */
    async listActiveEmailTemplates(): Promise<
        Pick<EmailTemplate, "id" | "name" | "notification_type">[]
    > {
        return apiClient.get("/admin/email-templates/active/")
    },

    // ── Email sending ─────────────────────────────────────────────────────────

    /** Send a single email to a user by ID or arbitrary address. */
    async sendEmail(
        payload: SingleEmailPayload
    ): Promise<{ message: string; data: { id: string; status: string } }> {
        return apiClient.post("/admin/email/send/", payload)
    },

    /** Send bulk email to a role or a list of user IDs. */
    async sendBulkEmail(
        payload: BulkEmailByRolePayload | BulkEmailByUsersPayload
    ): Promise<{ message: string; data: { bulk_send_id: string } }> {
        return apiClient.post("/admin/email/bulk/", payload)
    },

    // ── Email logs ────────────────────────────────────────────────────────────

    async listEmailLogs(
        params?: EmailLogFilters
    ): Promise<PaginatedResponse<EmailLog>> {
        return apiClient.get("/admin/email-logs/", { params })
    },

    async getEmailLog(id: string): Promise<EmailLog> {
        return apiClient.get(`/admin/email-logs/${id}/`)
    },

    // ── Admin chat (in-app messaging) ─────────────────────────────────────────

    /** List in-app messages sent by the current admin. */
    async listSentMessages(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<AdminChatMessage>> {
        return apiClient.get("/admin/chat/", { params })
    },

    /** Send an in-app message to any user. */
    async sendAdminMessage(
        payload: AdminChatPayload
    ): Promise<{ message: string; data: AdminChatMessage }> {
        return apiClient.post("/admin/chat/send/", payload)
    },

    /** Messages received by the current user from admins (auto-marks as read). */
    async listReceivedMessages(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<AdminChatMessage>> {
        return apiClient.get("/admin/chat/received/", { params })
    },

    async getAdminMessage(id: string): Promise<AdminChatMessage> {
        return apiClient.get(`/admin/chat/${id}/`)
    },

    async markAdminMessageRead(id: string): Promise<{ message: string }> {
        return apiClient.post(`/admin/chat/${id}/mark-read/`)
    },

    // ── Admin notes ───────────────────────────────────────────────────────────

    async listNotes(params?: AdminNoteFilters): Promise<AdminNote[]> {
        return apiClient.get("/admin/notes/", { params })
    },

    async getNote(id: string): Promise<AdminNote> {
        return apiClient.get(`/admin/notes/${id}/`)
    },

    async createNote(data: AdminNotePayload): Promise<AdminNote> {
        return apiClient.post("/admin/notes/", data)
    },

    async updateNote(id: string, data: Partial<AdminNotePayload>): Promise<AdminNote> {
        return apiClient.patch(`/admin/notes/${id}/`, data)
    },

    async deleteNote(id: string): Promise<void> {
        return apiClient.delete(`/admin/notes/${id}/`)
    },

    /** Toggle pin status — pinned notes appear first in listings. */
    async toggleNotePin(
        id: string
    ): Promise<{ message: string; data: { id: string; is_pinned: boolean } }> {
        return apiClient.post(`/admin/notes/${id}/pin/`)
    },

    // ── System configuration ──────────────────────────────────────────────────

    async listSystemConfig(): Promise<SystemConfig[]> {
        return apiClient.get("/admin/system-config/")
    },

    async getSystemConfig(id: string): Promise<SystemConfig> {
        return apiClient.get(`/admin/system-config/${id}/`)
    },

    /** Create a config entry (super_admin only). */
    async createSystemConfig(data: SystemConfigPayload): Promise<SystemConfig> {
        return apiClient.post("/admin/system-config/", data)
    },

    /** Update a config entry (super_admin only). */
    async updateSystemConfig(
        id: string,
        data: Partial<SystemConfigPayload>
    ): Promise<SystemConfig> {
        return apiClient.patch(`/admin/system-config/${id}/`, data)
    },

    /** Delete a config entry (super_admin only). */
    async deleteSystemConfig(id: string): Promise<void> {
        return apiClient.delete(`/admin/system-config/${id}/`)
    },

    // ── Job moderation ────────────────────────────────────────────────────────

    async listJobs(params?: AdminJobFilters): Promise<PaginatedResponse<JobPost>> {
        return apiClient.get("/admin/jobs/", { params })
    },

    async getJob(id: string): Promise<JobPost> {
        return apiClient.get(`/admin/jobs/${id}/`)
    },

    async updateJob(id: string, data: Partial<JobPost>): Promise<JobPost> {
        return apiClient.patch(`/admin/jobs/${id}/`, data)
    },

    async deleteJob(id: string): Promise<void> {
        return apiClient.delete(`/admin/jobs/${id}/`)
    },

    async publishJob(id: string): Promise<{ message: string }> {
        return apiClient.post(`/admin/jobs/${id}/publish/`)
    },

    async unpublishJob(id: string): Promise<{ message: string }> {
        return apiClient.post(`/admin/jobs/${id}/unpublish/`)
    },

    // ── Application oversight ─────────────────────────────────────────────────

    async listApplications(
        params?: AdminApplicationFilters
    ): Promise<PaginatedResponse<Application>> {
        return apiClient.get("/admin/applications/", { params })
    },

    async getApplication(id: string): Promise<Application> {
        return apiClient.get(`/admin/applications/${id}/`)
    },
}
