// client/services/onboarding.service.ts
import apiClient from "../lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import { OnboardingProcess, OnboardingTask } from "@/types/onboarding.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET|POST   /api/v1/onboarding/processes/
// GET|PATCH|PUT|DELETE /api/v1/onboarding/processes/{id}/
// GET|POST   /api/v1/onboarding/tasks/
// GET|PATCH|PUT|DELETE /api/v1/onboarding/tasks/{id}/
// POST       /api/v1/onboarding/tasks/{id}/complete/
// POST       /api/v1/onboarding/tasks/{id}/block/

export interface OnboardingProcessPayload {
    application: string
    start_date?: string
    notes?: string
}

export interface OnboardingProcessUpdatePayload {
    start_date?: string
    notes?: string
    status?: "not_started" | "in_progress" | "blocked" | "completed"
}

export interface OnboardingTaskPayload {
    process: string
    title: string
    category?: "visa" | "travel" | "documentation" | "it_setup" | "orientation" | "other"
    assigned_to?: string
    due_date?: string
    notes?: string
}

export interface OnboardingTaskUpdatePayload {
    title?: string
    category?: "visa" | "travel" | "documentation" | "it_setup" | "orientation" | "other"
    status?: "pending" | "in_progress" | "completed" | "blocked"
    assigned_to?: string
    due_date?: string
    notes?: string
}

export interface OnboardingTaskFilters {
    process?: string
    assigned_to?: string
    status?: "pending" | "in_progress" | "completed" | "blocked"
}

export const onboardingService = {

    // ── Onboarding processes ──────────────────────────────────────────────────

    async listProcesses(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<OnboardingProcess>> {
        return apiClient.get("/onboarding/processes/", { params })
    },

    async getProcess(id: string): Promise<OnboardingProcess> {
        return apiClient.get(`/onboarding/processes/${id}/`)
    },

    /** Internal staff: manually create an onboarding process. */
    async createProcess(data: OnboardingProcessPayload): Promise<OnboardingProcess> {
        return apiClient.post("/onboarding/processes/", data)
    },

    async updateProcess(
        id: string,
        data: OnboardingProcessUpdatePayload
    ): Promise<OnboardingProcess> {
        return apiClient.patch(`/onboarding/processes/${id}/`, data)
    },

    async deleteProcess(id: string): Promise<void> {
        return apiClient.delete(`/onboarding/processes/${id}/`)
    },

    // ── Onboarding tasks ──────────────────────────────────────────────────────

    async listTasks(
        params?: OnboardingTaskFilters
    ): Promise<PaginatedResponse<OnboardingTask>> {
        return apiClient.get("/onboarding/tasks/", { params })
    },

    async getTask(id: string): Promise<OnboardingTask> {
        return apiClient.get(`/onboarding/tasks/${id}/`)
    },

    /** Create a task and notify the assignee. */
    async createTask(data: OnboardingTaskPayload): Promise<OnboardingTask> {
        return apiClient.post("/onboarding/tasks/", data)
    },

    async updateTask(
        id: string,
        data: OnboardingTaskUpdatePayload
    ): Promise<OnboardingTask> {
        return apiClient.patch(`/onboarding/tasks/${id}/`, data)
    },

    async deleteTask(id: string): Promise<void> {
        return apiClient.delete(`/onboarding/tasks/${id}/`)
    },

    /** Mark a task as completed. Cascades to parent process if all tasks are done. */
    async markTaskComplete(id: string): Promise<{ message: string }> {
        return apiClient.post(`/onboarding/tasks/${id}/complete/`)
    },

    /** Mark a task as blocked with an optional reason. Cascades to parent process. */
    async markTaskBlocked(id: string, reason?: string): Promise<{ message: string }> {
        return apiClient.post(`/onboarding/tasks/${id}/block/`, { reason })
    },
}
