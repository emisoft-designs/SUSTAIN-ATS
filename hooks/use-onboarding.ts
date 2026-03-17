"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { onboardingService } from "@/services/onboarding.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"
import type {
    OnboardingProcessPayload,
    OnboardingProcessUpdatePayload,
    OnboardingTaskPayload,
    OnboardingTaskUpdatePayload,
    OnboardingTaskFilters,
} from "@/services/onboarding.service"

// ─────────────────────────────────────────────────────────────────────────────
// Onboarding Processes
// ─────────────────────────────────────────────────────────────────────────────

export function useOnboardingProcesses(params?: Record<string, unknown>) {
    return useQuery({
        queryKey:  QUERY_KEYS.onboarding.processes(params),
        queryFn:   () => onboardingService.listProcesses(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useOnboardingProcess(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.onboarding.process(id),
        queryFn:   () => onboardingService.getProcess(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateOnboardingProcess() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: OnboardingProcessPayload) => onboardingService.createProcess(data),
        onSuccess: (created) => {
            queryClient.setQueryData(QUERY_KEYS.onboarding.process(created.id), created)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.all })
        },
    })
}

export function useUpdateOnboardingProcess() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: OnboardingProcessUpdatePayload }) =>
            onboardingService.updateProcess(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.onboarding.process(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.processes() })
        },
    })
}

export function useDeleteOnboardingProcess() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => onboardingService.deleteProcess(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.onboarding.process(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.processes() })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Onboarding Tasks
// ─────────────────────────────────────────────────────────────────────────────

export function useOnboardingTasks(filters?: OnboardingTaskFilters) {
    return useQuery({
        queryKey:  QUERY_KEYS.onboarding.tasks(filters as Record<string, unknown>),
        queryFn:   () => onboardingService.listTasks(filters),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useOnboardingTask(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.onboarding.task(id),
        queryFn:   () => onboardingService.getTask(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useCreateOnboardingTask() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: OnboardingTaskPayload) => onboardingService.createTask(data),
        onSuccess: (created) => {
            queryClient.setQueryData(QUERY_KEYS.onboarding.task(created.id), created)
            // Invalidate the process so its embedded tasks array refreshes.
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.process(created.process) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.tasks() })
        },
    })
}

export function useUpdateOnboardingTask() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: OnboardingTaskUpdatePayload }) =>
            onboardingService.updateTask(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.onboarding.task(id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.tasks() })
        },
    })
}

export function useDeleteOnboardingTask() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => onboardingService.deleteTask(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.onboarding.task(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.tasks() })
        },
    })
}

/** Mark a task complete. Cascades to parent process when all tasks are done. */
export function useMarkTaskComplete() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => onboardingService.markTaskComplete(id),
        onSuccess: (_data, id) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.task(id) })
            // Also re-fetch processes since cascade may update parent status.
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.all })
        },
    })
}

/** Mark a task blocked with an optional reason. */
export function useMarkTaskBlocked() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
            onboardingService.markTaskBlocked(id, reason),
        onSuccess: (_data, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.task(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.onboarding.all })
        },
    })
}
