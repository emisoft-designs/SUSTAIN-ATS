"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { applicationsService } from "@/services/applications.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"
import type { ApplicationFilters, Application, ApplicationVideoPayload, StageAdvancePayload, RecruiterDecisionPayload } from "@/types/applications.types"
import type { ApplicationCreatePayload } from "@/services/applications.service"

// ─────────────────────────────────────────────────────────────────────────────
// Queries
// ─────────────────────────────────────────────────────────────────────────────

export function useApplications(filters?: ApplicationFilters) {
    return useQuery({
        queryKey:        QUERY_KEYS.applications.list(filters),
        queryFn:         () => applicationsService.listApplications(filters),
        staleTime:       STALE_TIMES.MEDIUM,
        placeholderData: keepPreviousData,
    })
}

export function useApplication(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.applications.detail(id),
        queryFn:   () => applicationsService.getApplication(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useApplicationVerification(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.applications.verification(id),
        queryFn:   () => applicationsService.getVerificationStatus(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.SHORT,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutations
// ─────────────────────────────────────────────────────────────────────────────

/** Candidate submits an application for a job. */
export function useCreateApplication() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (data: ApplicationCreatePayload) =>
            applicationsService.createApplication(data),
        onSuccess: (created) => {
            queryClient.setQueryData(QUERY_KEYS.applications.detail(created.id), created)
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.all })
        },
    })
}

export function useUpdateApplication() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, data }: { id: string; data: Partial<Application> }) =>
            applicationsService.updateApplication(id, data),
        onSuccess: (updated, { id }) => {
            queryClient.setQueryData(QUERY_KEYS.applications.detail(id), updated)
        },
    })
}

export function useDeleteApplication() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => applicationsService.deleteApplication(id),
        onSuccess: (_data, id) => {
            queryClient.removeQueries({ queryKey: QUERY_KEYS.applications.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.all })
        },
    })
}

/**
 * Advance an application to the next pipeline stage.
 *
 * Optimistic update: immediately reflects the new stage in the detail cache
 * while the server processes the advance (which may queue a background check).
 * Rolls back cleanly on failure.
 */
export function useAdvanceApplicationStage() {
    const queryClient = useQueryClient()

    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: StageAdvancePayload }) =>
            applicationsService.advanceStage(id, payload),

        onMutate: async ({ id, payload }) => {
            await queryClient.cancelQueries({ queryKey: QUERY_KEYS.applications.detail(id) })

            const previousApplication = queryClient.getQueryData<Application>(
                QUERY_KEYS.applications.detail(id)
            )

            queryClient.setQueryData<Application>(QUERY_KEYS.applications.detail(id), (old) =>
                old ? { ...old, stage: payload.next_stage } : old!
            )

            return { previousApplication, id }
        },

        onError: (_err, _vars, context) => {
            if (context?.previousApplication) {
                queryClient.setQueryData(
                    QUERY_KEYS.applications.detail(context.id),
                    context.previousApplication
                )
            }
        },

        onSettled: (_data, _err, { id }) => {
            // Re-sync from server — the response includes the final status field
            // which may differ from the optimistic value (e.g. pending_verification).
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.all })
        },
    })
}

/**
 * Manually queue a background verification re-check.
 * Invalidates both the application detail and its verification sub-resource.
 */
export function useRecheckApplicationVerification() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, force = false }: { id: string; force?: boolean }) =>
            applicationsService.recheckVerification(id, force),
        onSuccess: (_data, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.verification(id) })
        },
    })
}

/** Recruiter records an approve / reject / shortlist decision. */
export function useRecruiterDecision() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ id, payload }: { id: string; payload: RecruiterDecisionPayload }) =>
            applicationsService.recruiterDecision(id, payload),
        onSuccess: (_data, { id }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.all })
        },
    })
}

/** Candidate withdraws their own application. */
export function useWithdrawApplication() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (id: string) => applicationsService.withdrawApplication(id),
        onSuccess: (_data, id) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.detail(id) })
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.all })
        },
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Application videos
// ─────────────────────────────────────────────────────────────────────────────

/** List all videos submitted for a given application. */
export function useApplicationVideos(applicationId: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.applications.videos(applicationId),
        queryFn:   () => applicationsService.listApplicationVideos(applicationId),
        enabled:   !!applicationId,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

/**
 * Submit a video for an application.
 * The server enforces that the application is at stage 'video_intro' or 'assessment'
 * and that the submitter owns the application.
 */
export function useSubmitApplicationVideo() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({
            applicationId,
            data,
        }: {
            applicationId: string
            data: ApplicationVideoPayload
        }) => applicationsService.submitApplicationVideo(applicationId, data),
        onSuccess: (_video, { applicationId }) => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.videos(applicationId) })
        },
    })
}
