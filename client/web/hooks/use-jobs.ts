"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { jobsService } from "@/services/jobs.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"
import type { JobFilters } from "@/types/jobs.types"
import type { JobPost } from "@/types/jobs.types"
import type { JobCreatePayload, JobUpdatePayload } from "@/services/jobs.service"

// ─────────────────────────────────────────────────────────────────────────────
// Queries
// ─────────────────────────────────────────────────────────────────────────────

/**
 * List job posts.
 * `keepPreviousData` prevents the UI from flickering blank while new filter
 * params are in-flight — the old page stays visible until the new one arrives.
 */
export function useJobs(filters?: JobFilters) {
    return useQuery({
        queryKey:        QUERY_KEYS.jobs.list(filters),
        queryFn:         () => jobsService.listJobs(filters),
        staleTime:       STALE_TIMES.MEDIUM,
        placeholderData: keepPreviousData,
    })
}

export function useJob(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.jobs.detail(id),
        queryFn:   () => jobsService.getJob(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useJobPipeline(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.jobs.pipeline(id),
        queryFn:   () => jobsService.getJobPipeline(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.SHORT,
    })
}

export function useRecommendedCandidates(jobId: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.jobs.recommended(jobId),
        queryFn:   () => jobsService.getRecommendedCandidates(jobId),
        enabled:   !!jobId,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutations
// ─────────────────────────────────────────────────────────────────────────────

export function useCreateJob() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (data: JobCreatePayload) => jobsService.createJob(data),
        onSuccess: (created) => {
            // Seed the detail cache immediately so navigating to the job page
            // doesn't require a round-trip.
            queryClient.setQueryData(QUERY_KEYS.jobs.detail(created.id), created)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.all })
        },
    })
}

/**
 * Update a job post with optimistic UI.
 *
 * Flow:
 *  1. onMutate  — cancel in-flight refetches, snapshot old value, apply
 *                 pessimistic change to the detail cache.
 *  2. onError   — roll back to the snapshot if the server rejects the change.
 *  3. onSettled — always re-sync detail + list from the server.
 */
export function useUpdateJob() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: JobUpdatePayload }) =>
            jobsService.updateJob(id, data),

        onMutate: async ({ id, data }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.jobs.detail(id) })

            const previousJob = queryClient.getQueryData<JobPost>(
                QUERY_KEYS.jobs.detail(id)
            )

            queryClient.setQueryData<JobPost>(QUERY_KEYS.jobs.detail(id), (old) =>
                old ? { ...old, ...data } : old!
            )

            return { previousJob, id }
        },

        onError: (_err, _vars, context) => {
            if (context?.previousJob) {
                queryClient.setQueryData(
                    QUERY_KEYS.jobs.detail(context.id),
                    context.previousJob
                )
            }
        },

        onSettled: (_data, _err, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.all })
        },
    })
}

/** Full replace (PUT) — uses the same optimistic pattern as PATCH. */
export function useReplaceJob() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: JobCreatePayload }) =>
            jobsService.replaceJob(id, data),

        onMutate: async ({ id, data }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.jobs.detail(id) })
            const previousJob = queryClient.getQueryData<JobPost>(QUERY_KEYS.jobs.detail(id))
            queryClient.setQueryData<JobPost>(QUERY_KEYS.jobs.detail(id), (old) =>
                old ? { ...old, ...data } : old!
            )
            return { previousJob, id }
        },

        onError: (_err, _vars, context) => {
            if (context?.previousJob) {
                queryClient.setQueryData(QUERY_KEYS.jobs.detail(context.id), context.previousJob)
            }
        },

        onSettled: (_data, _err, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.all })
        },
    })
}

export function useDeleteJob() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: string) => jobsService.deleteJob(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.jobs.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.all })
        },
    })
}

export function usePublishJob() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: string) => jobsService.publishJob(id),
        onSuccess: (_data, id) => {
            // Patch the cached job so `is_published` flips immediately.
            queryClient.setQueryData<JobPost>(QUERY_KEYS.jobs.detail(id), (old) =>
                old ? { ...old, is_published: true } : old!
            )
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.all })
        },
    })
}

/**
 * Generate (or regenerate) the AI summary for a job post.
 * On success the updated JobPost is seeded into the detail cache so the UI
 * reflects the new summary without an extra round-trip.
 */
export function useGenerateJobSummary() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: string) => jobsService.generateSummary(id),
        onSuccess: (updated) => {
            queryClient.setQueryData(QUERY_KEYS.jobs.detail(updated.id), updated)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.all })
        },
    })
}

export function useUnpublishJob() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: (id: string) => jobsService.unpublishJob(id),
        onSuccess: (_data, id) => {
            queryClient.setQueryData<JobPost>(QUERY_KEYS.jobs.detail(id), (old) =>
                old ? { ...old, is_published: false } : old!
            )
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.all })
        },
    })
}
