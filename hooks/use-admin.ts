"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { adminService } from "@/services/admin.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"
import type {
    AdminUserFilters,
    AdminCreateUserPayload,
    ChangeRolePayload,
    SendEmailPayload,
    SendMessagePayload,
    EmailTemplatePayload,
    SingleEmailPayload,
    BulkEmailByRolePayload,
    BulkEmailByUsersPayload,
    EmailLogFilters,
    AdminChatPayload,
    AdminNotePayload,
    AdminNoteFilters,
    SystemConfigPayload,
    AdminJobFilters,
    AdminApplicationFilters,
} from "@/services/admin.service"
import type { AuthUser } from "@/types/auth.types"
import type { JobPost } from "@/types/jobs.types"

// ─────────────────────────────────────────────────────────────────────────────
// User Management  (/api/v1/admin/users/)
// ─────────────────────────────────────────────────────────────────────────────

export function useAdminUsers(params?: AdminUserFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.userList(params as Record<string, unknown>),
        queryFn:   () => adminService.listUsers(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useAdminUser(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.userDetail(id),
        queryFn:   () => adminService.getUser(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useAdminCreateUser() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: AdminCreateUserPayload) => adminService.createUser(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.all })
        },
    })
}

export function useAdminUpdateUser() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<AuthUser> }) =>
            adminService.updateUser(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.admin.userDetail(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.userList() })
        },
    })
}

export function useAdminHardDeleteUser() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.hardDeleteUser(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.admin.userDetail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.userList() })
        },
    })
}

export function useAdminSuspendUser() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.suspendUser(id),
        onSuccess: (_data, id) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.userDetail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.userList() })
        },
    })
}

export function useAdminActivateUser() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.activateUser(id),
        onSuccess: (_data, id) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.userDetail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.userList() })
        },
    })
}

export function useAdminChangeUserRole() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: ChangeRolePayload }) =>
            adminService.changeUserRole(id, payload),
        onSuccess: (_data, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.userDetail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.userList() })
        },
    })
}

export function useSendUserEmail() {
    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: SendEmailPayload }) =>
            adminService.sendUserEmail(id, payload),
    })
}

export function useSendUserMessage() {
    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: SendMessagePayload }) =>
            adminService.sendUserMessage(id, payload),
    })
}

export function useAdminUserNotes(userId: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.notes({ resource_type: "user", resource_id: userId }),
        queryFn:   () => adminService.getUserNotes(userId),
        enabled:   !!userId,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Email Templates
// ─────────────────────────────────────────────────────────────────────────────

export function useAdminEmailTemplates() {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.emailTemplates(),
        queryFn:   () => adminService.listEmailTemplates(),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useAdminEmailTemplate(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.emailTemplate(id),
        queryFn:   () => adminService.getEmailTemplate(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

export function useCreateEmailTemplate() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: EmailTemplatePayload) => adminService.createEmailTemplate(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.emailTemplates() })
        },
    })
}

export function useUpdateEmailTemplate() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<EmailTemplatePayload> }) =>
            adminService.updateEmailTemplate(id, data),
        onSuccess: (_updated, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.emailTemplate(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.emailTemplates() })
        },
    })
}

export function useDeleteEmailTemplate() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.deleteEmailTemplate(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.admin.emailTemplate(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.emailTemplates() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Email Sending
// ─────────────────────────────────────────────────────────────────────────────

export function useSendEmail() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (payload: SingleEmailPayload) => adminService.sendEmail(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.emailLogs() })
        },
    })
}

export function useSendBulkEmail() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (payload: BulkEmailByRolePayload | BulkEmailByUsersPayload) =>
            adminService.sendBulkEmail(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.emailLogs() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Email Logs
// ─────────────────────────────────────────────────────────────────────────────

export function useEmailLogs(params?: EmailLogFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.emailLogs(params as Record<string, unknown>),
        queryFn:   () => adminService.listEmailLogs(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useEmailLog(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.emailLog(id),
        queryFn:   () => adminService.getEmailLog(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Admin Chat (in-app messages)
// ─────────────────────────────────────────────────────────────────────────────

export function useAdminSentMessages(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.sentMessages(params),
        queryFn:   () => adminService.listSentMessages(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useAdminReceivedMessages(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.receivedMessages(params),
        queryFn:   () => adminService.listReceivedMessages(params),
        staleTime: STALE_TIMES.SHORT,
    })
}

export function useAdminChatMessage(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.chatMessage(id),
        queryFn:   () => adminService.getAdminMessage(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

export function useSendAdminMessage() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (payload: AdminChatPayload) => adminService.sendAdminMessage(payload),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.sentMessages() })
        },
    })
}

export function useMarkAdminMessageRead() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.markAdminMessageRead(id),
        onSuccess: (_data, id) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.chatMessage(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.receivedMessages() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Admin Notes
// ─────────────────────────────────────────────────────────────────────────────

export function useAdminNotes(params?: AdminNoteFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.notes(params as Record<string, unknown>),
        queryFn:   () => adminService.listNotes(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useAdminNote(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.note(id),
        queryFn:   () => adminService.getNote(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateAdminNote() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: AdminNotePayload) => adminService.createNote(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.notes() })
        },
    })
}

export function useUpdateAdminNote() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<AdminNotePayload> }) =>
            adminService.updateNote(id, data),
        onSuccess: (_updated, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.note(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.notes() })
        },
    })
}

export function useDeleteAdminNote() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.deleteNote(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.admin.note(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.notes() })
        },
    })
}

export function useToggleNotePin() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.toggleNotePin(id),
        onSuccess: (_data, id) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.note(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.notes() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// System Configuration
// ─────────────────────────────────────────────────────────────────────────────

export function useSystemConfig() {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.systemConfig(),
        queryFn:   () => adminService.listSystemConfig(),
        staleTime: STALE_TIMES.LONG,
    })
}

export function useSystemConfigEntry(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.configEntry(id),
        queryFn:   () => adminService.getSystemConfig(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.LONG,
    })
}

export function useCreateSystemConfig() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: SystemConfigPayload) => adminService.createSystemConfig(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.systemConfig() })
        },
    })
}

export function useUpdateSystemConfig() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<SystemConfigPayload> }) =>
            adminService.updateSystemConfig(id, data),
        onSuccess: (_updated, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.configEntry(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.systemConfig() })
        },
    })
}

export function useDeleteSystemConfig() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.deleteSystemConfig(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.admin.configEntry(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.systemConfig() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Job Moderation
// ─────────────────────────────────────────────────────────────────────────────

export function useAdminJobs(params?: AdminJobFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.jobs(params as Record<string, unknown>),
        queryFn:   () => adminService.listJobs(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useAdminJob(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.job(id),
        queryFn:   () => adminService.getJob(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useAdminUpdateJob() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<JobPost> }) =>
            adminService.updateJob(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.admin.job(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.jobs() })
        },
    })
}

export function useAdminDeleteJob() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.deleteJob(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.admin.job(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.jobs() })
        },
    })
}

export function useAdminPublishJob() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.publishJob(id),
        onSuccess: (_data, id) => {
            queryClient.setQueryData<JobPost>(QUERY_KEYS.admin.job(id), (old) =>
                old ? { ...old, is_published: true } : old!
            )
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.jobs() })
        },
    })
}

export function useAdminUnpublishJob() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => adminService.unpublishJob(id),
        onSuccess: (_data, id) => {
            queryClient.setQueryData<JobPost>(QUERY_KEYS.admin.job(id), (old) =>
                old ? { ...old, is_published: false } : old!
            )
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.jobs() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Application Oversight
// ─────────────────────────────────────────────────────────────────────────────

export function useAdminApplications(params?: AdminApplicationFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.applications(params as Record<string, unknown>),
        queryFn:   () => adminService.listApplications(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useAdminApplication(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.admin.application(id),
        queryFn:   () => adminService.getApplication(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}
