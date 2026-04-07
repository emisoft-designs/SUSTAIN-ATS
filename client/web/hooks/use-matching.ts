"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { matchingService } from "@/services/matching.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"

// ─────────────────────────────────────────────────────────────────────────────
// Queries
// ─────────────────────────────────────────────────────────────────────────────

/**
 * List match scores.
 * Internal staff: filterable by job_id / candidate_id.
 * Candidates: returns only their own computed scores.
 */
export function useMatchScores(params?: { job_id?: string; candidate_id?: string }) {
    return useQuery({
        queryKey:  QUERY_KEYS.matching.scores(params),
        queryFn:   () => matchingService.listScores(params),
        staleTime: STALE_TIMES.MEDIUM,
    })
}

export function useMatchScore(id: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.matching.scoreById(id),
        queryFn:   () => matchingService.getScore(id),
        enabled:   !!id,
        staleTime: STALE_TIMES.MEDIUM,
    })
}

/** Fetch the match score for a specific application (by candidate + job IDs). */
export function useMatchByApplication(jobId: string, candidateId?: string) {
    return useQuery({
        queryKey:  QUERY_KEYS.matching.byApplication(jobId, candidateId),
        queryFn:   () => matchingService.getMatchByApplication(jobId, candidateId),
        enabled:   !!jobId,
        staleTime: STALE_TIMES.MEDIUM,
        retry:     false,  // 404 is expected when not yet computed — don't spam
    })
}

/** Candidate: top 20 AI-recommended jobs ordered by ranking score. */
export function useMyRecommendedJobs(enabled = true) {
    return useQuery({
        queryKey:  QUERY_KEYS.matching.myJobs(),
        queryFn:   () => matchingService.getMyRecommendedJobs(),
        staleTime: STALE_TIMES.MEDIUM,
        enabled,
    })
}

// ─────────────────────────────────────────────────────────────────────────────
// Mutations
// ─────────────────────────────────────────────────────────────────────────────

/** Internal: manually queue candidate ↔ job matching computation. */
export function useTriggerMatch() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ candidateId, jobId }: { candidateId: string; jobId: string }) =>
            matchingService.triggerMatch(candidateId, jobId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.matching.all })
        },
    })
}

/** Internal: trigger LLM narrative review for the top matches of a job. */
export function useTriggerLLMReview() {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (jobId: string) => matchingService.triggerLLMReview(jobId),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: QUERY_KEYS.matching.all })
        },
    })
}
