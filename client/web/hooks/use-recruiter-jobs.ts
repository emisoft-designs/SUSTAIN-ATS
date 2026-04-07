"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { recruiterJobsService } from "@/services/recruiter-jobs.service"
import type {
  JobApplicationFilters,
  ApproveRejectPayload,
  SuggestCandidatesPayload,
} from "@/services/recruiter-jobs.service"
import { QUERY_KEYS, STALE_TIMES } from "@/constants"

// ─────────────────────────────────────────────────────────────────────────────
// Extended QUERY_KEYS for recruiter-job features
// These follow the same nested pattern as the base QUERY_KEYS object.
// Add these to your constants/query-keys.ts if you prefer co-location.
// ─────────────────────────────────────────────────────────────────────────────

export const RECRUITER_JOB_KEYS = {
  jobApplications: (jobId: string, params?: JobApplicationFilters) =>
    ["jobs", jobId, "applications", params] as const,

  jobApplication: (jobId: string, appId: string) =>
    ["jobs", jobId, "applications", appId] as const,

  jobCandidateSearch: (jobId: string, query: string) =>
    ["jobs", jobId, "candidateSearch", query] as const,

  interviewerRecommendations: (jobId: string) =>
    ["jobs", jobId, "interviewerRecommendations"] as const,
}

// ─────────────────────────────────────────────────────────────────────────────
// Job-scoped applications
// ─────────────────────────────────────────────────────────────────────────────

/**
 * List all applications for a specific job post.
 * Recruiter sees only applications for jobs they posted (server-enforced).
 */
export function useJobApplications(jobId: string, params?: JobApplicationFilters) {
  return useQuery({
    queryKey:  RECRUITER_JOB_KEYS.jobApplications(jobId, params),
    queryFn:   () => recruiterJobsService.listJobApplications(jobId, params),
    enabled:   !!jobId,
    staleTime: STALE_TIMES.SHORT,
  })
}

export function useJobApplication(jobId: string, appId: string) {
  return useQuery({
    queryKey:  RECRUITER_JOB_KEYS.jobApplication(jobId, appId),
    queryFn:   () => recruiterJobsService.getJobApplication(jobId, appId),
    enabled:   !!jobId && !!appId,
    staleTime: STALE_TIMES.SHORT,
  })
}

/** Recruiter records a decision (approve / reject / shortlist) on a job application. */
export function useDecideJobApplication() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      jobId,
      appId,
      payload,
    }: {
      jobId: string
      appId: string
      payload: { decision: "approved" | "rejected" | "shortlisted"; notes?: string }
    }) => recruiterJobsService.decideJobApplication(jobId, appId, payload),
    onSuccess: (_data, { jobId, appId }) => {
      queryClient.invalidateQueries({ queryKey: RECRUITER_JOB_KEYS.jobApplication(jobId, appId) })
      queryClient.invalidateQueries({ queryKey: RECRUITER_JOB_KEYS.jobApplications(jobId) })
      // Also refresh the global applications list
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.applications.all })
    },
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Candidate search within job context (top-10 AI matches)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Search for top-10 AI-matched candidates for a specific job.
 * Only enabled when a query string is provided — this prevents auto-firing.
 * Accessible only from the job details context.
 */
export function useJobCandidateSearch(jobId: string, query: string) {
  return useQuery({
    queryKey:  RECRUITER_JOB_KEYS.jobCandidateSearch(jobId, query),
    queryFn:   () => recruiterJobsService.searchCandidatesForJob(jobId, query),
    enabled:   !!jobId && query.trim().length >= 2,
    staleTime: STALE_TIMES.MEDIUM,
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Interviewer recommendations
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetch candidates that interviewers have recommended after passing the
 * recruitment pipeline for a specific job.
 * These appear in the Job Details page as a dedicated tab.
 */
export function useInterviewerRecommendations(jobId: string) {
  return useQuery({
    queryKey:  RECRUITER_JOB_KEYS.interviewerRecommendations(jobId),
    queryFn:   () => recruiterJobsService.listInterviewerRecommendations(jobId),
    enabled:   !!jobId,
    staleTime: STALE_TIMES.SHORT,
  })
}

/**
 * Recruiter approves a pipeline-recommended candidate.
 * On success:
 *   - The recommendation record updates recruiter_approved = true
 *   - A chat room is created between recruiter and candidate
 *   - Both caches are invalidated so the UI reflects the new state
 */
export function useApproveInterviewerRecommendation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      jobId,
      candidateId,
      payload,
    }: {
      jobId: string
      candidateId: string
      payload?: ApproveRejectPayload
    }) => recruiterJobsService.approveInterviewerRecommendation(jobId, candidateId, payload),
    onSuccess: (_data, { jobId }) => {
      queryClient.invalidateQueries({
        queryKey: RECRUITER_JOB_KEYS.interviewerRecommendations(jobId),
      })
      // Chat rooms list may now include a new room
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.chat.rooms() })
      // Notification list may have a new approval notification
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.all })
    },
  })
}

/** Recruiter rejects a pipeline-recommended candidate. */
export function useRejectInterviewerRecommendation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      jobId,
      candidateId,
      payload,
    }: {
      jobId: string
      candidateId: string
      payload?: ApproveRejectPayload
    }) => recruiterJobsService.rejectInterviewerRecommendation(jobId, candidateId, payload),
    onSuccess: (_data, { jobId }) => {
      queryClient.invalidateQueries({
        queryKey: RECRUITER_JOB_KEYS.interviewerRecommendations(jobId),
      })
    },
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Candidate suggestion to interview pipeline
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Recruiter suggests one or more candidates to the interview pipeline for a job.
 * These candidates gain priority placement at the top of the interviewer queue,
 * sorted by AI match score within the priority group.
 *
 * Can be used for:
 *   - Candidates found via the job-context search
 *   - Multiple selections from the candidate pool
 */
export function useSuggestCandidates() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      jobId,
      payload,
    }: {
      jobId: string
      payload: SuggestCandidatesPayload
    }) => recruiterJobsService.suggestCandidates(jobId, payload),
    onSuccess: (_data, { jobId }) => {
      // Refresh candidate search results for this job (is_suggested flags change)
      queryClient.invalidateQueries({
        queryKey: ["jobs", jobId, "candidateSearch"],
      })
      // The job pipeline view may reflect priority candidates
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs.pipeline(jobId) })
      // Applications list for the job may be reordered
      queryClient.invalidateQueries({
        queryKey: RECRUITER_JOB_KEYS.jobApplications(jobId),
      })
    },
  })
}