// client/services/recruiter-jobs.service.ts
//
// Recruiter-scoped job post features:
//   - Applications for a specific job post (recruiter sees only their own jobs)
//   - Top-10 AI candidate search within a job's context
//   - Interviewer-recommended candidates for a job (passed pipeline)
//   - Recruiter approving / rejecting a recommended candidate
//   - Recruiter suggesting candidates to interviewers (priority queue)
//   - Recruiter initiating chat with an interviewer-recommended candidate

import apiClient from "@/lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import { Application, ApplicationStage, RecruiterDecisionPayload } from "@/types/applications.types"
import { CandidateProfileSummary } from "@/types/candidate.types"
import { JobMatchScore } from "@/types/matching.types"

// ─────────────────────────────────────────────────────────────────────────────
// Route map (backend endpoints to implement / expose)
// ─────────────────────────────────────────────────────────────────────────────
//
// GET  /api/v1/jobs/{id}/applications/
//   → list all applications for this job post (recruiter sees only own)
//
// GET  /api/v1/jobs/{id}/applications/{app_id}/
//   → retrieve a single application for this job
//
// POST /api/v1/jobs/{id}/applications/{app_id}/decide/
//   → recruiter approves/rejects/shortlists an application
//
// GET  /api/v1/jobs/{id}/search-candidates/?q=...
//   → top-10 AI-matched candidates for this job (keyword search over embeddings)
//
// GET  /api/v1/jobs/{id}/interviewer-recommendations/
//   → candidates recommended by interviewers who passed the pipeline for this job
//
// POST /api/v1/jobs/{id}/interviewer-recommendations/{candidate_id}/approve/
//   → recruiter approves a pipeline-recommended candidate (can now chat with them)
//
// POST /api/v1/jobs/{id}/interviewer-recommendations/{candidate_id}/reject/
//   → recruiter rejects a pipeline-recommended candidate
//
// POST /api/v1/jobs/{id}/suggest-candidates/
//   → recruiter suggests one or more candidates to the interview pipeline
//      these are given priority ordering at the top of the interview queue
//
// POST /api/v1/chat/rooms/
//   → recruiter opens a chat room with an approved candidate (handled by chat.service)

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface JobApplicationFilters {
  stage?: ApplicationStage
  status?: string
  search?: string
  ordering?: string
  page?: number
  page_size?: number
}

export interface CandidateSearchResult {
  candidate: CandidateProfileSummary
  match_score: JobMatchScore
  is_suggested: boolean  // already in suggestion queue for this job
}

/** Candidate recommended by interviewers after passing the pipeline */
export interface InterviewerRecommendation {
  id: string
  job: string
  candidate: string
  candidate_name: string
  candidate_email: string
  candidate_headline?: string
  candidate_avatar_url?: string
  interview_score: number
  final_score: number
  recommendation_notes?: string
  recommended_by: string        // interviewer UUID
  recommended_by_name: string
  recommended_at: string        // ISO datetime
  /** recruiter_approved: null = pending, true = approved, false = rejected */
  recruiter_approved: boolean | null
  recruiter_notes?: string
  approved_at?: string | null
  /** true once the recruiter has approved and a chat room exists */
  chat_room_id?: string | null
}

export interface ApproveRejectPayload {
  notes?: string
}

export interface SuggestCandidatesPayload {
  /** Array of candidate UUIDs (CandidateProfile) to prioritise */
  candidate_ids: string[]
  notes?: string
}

export interface SuggestCandidatesResponse {
  message: string
  /** number of candidates successfully queued */
  queued: number
  /** UUIDs that were already in the queue */
  already_queued: string[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Service
// ─────────────────────────────────────────────────────────────────────────────

export const recruiterJobsService = {

  // ── Job-scoped applications ─────────────────────────────────────────────────

  /**
   * List all applications submitted for a specific job post.
   * Server enforces that the recruiter can only access their own job's applications.
   */
  async listJobApplications(
    jobId: string,
    params?: JobApplicationFilters,
  ): Promise<PaginatedResponse<Application>> {
    return apiClient.get(`/jobs/${jobId}/applications/`, { params })
  },

  async getJobApplication(jobId: string, appId: string): Promise<Application> {
    return apiClient.get(`/jobs/${jobId}/applications/${appId}/`)
  },

  /** Recruiter records an approve / reject / shortlist decision on a job application. */
  async decideJobApplication(
    jobId: string,
    appId: string,
    payload: RecruiterDecisionPayload,
  ): Promise<{ message: string; data: Application }> {
    return apiClient.post(`/jobs/${jobId}/applications/${appId}/decide/`, payload)
  },

  // ── Candidate search (top-10 AI-matched) ───────────────────────────────────

  /**
   * Search for candidates that best match a job post.
   * Returns up to 10 results ordered by AI match score.
   * Only accessible from within the job details context.
   */
  async searchCandidatesForJob(
    jobId: string,
    query: string,
  ): Promise<CandidateSearchResult[]> {
    return apiClient.get(`/jobs/${jobId}/search-candidates/`, {
      params: { q: query },
    })
  },

  // ── Interviewer recommendations ─────────────────────────────────────────────

  /**
   * List candidates that interviewers have recommended for this job after
   * passing the recruitment pipeline.
   * Recruiter sees: interview score, recommendation notes, approval status.
   */
  async listInterviewerRecommendations(
    jobId: string,
  ): Promise<InterviewerRecommendation[]> {
    return apiClient.get(`/jobs/${jobId}/interviewer-recommendations/`)
  },

  /**
   * Recruiter approves a pipeline-recommended candidate.
   * On success the server creates (or returns) a chat room between the recruiter
   * and the candidate — the response includes the chat_room_id.
   */
  async approveInterviewerRecommendation(
    jobId: string,
    candidateId: string,
    payload?: ApproveRejectPayload,
  ): Promise<InterviewerRecommendation> {
    return apiClient.post(
      `/jobs/${jobId}/interviewer-recommendations/${candidateId}/approve/`,
      payload ?? {},
    )
  },

  /** Recruiter rejects a pipeline-recommended candidate after personal screening. */
  async rejectInterviewerRecommendation(
    jobId: string,
    candidateId: string,
    payload?: ApproveRejectPayload,
  ): Promise<InterviewerRecommendation> {
    return apiClient.post(
      `/jobs/${jobId}/interviewer-recommendations/${candidateId}/reject/`,
      payload ?? {},
    )
  },

  // ── Candidate suggestion to pipeline ───────────────────────────────────────

  /**
   * Recruiter suggests one or more candidates (found via search or candidate
   * pool) to be prioritised in the interview pipeline for a specific job.
   * These candidates' applications will appear at the top of the interviewer's
   * queue, in match-score order.
   */
  async suggestCandidates(
    jobId: string,
    payload: SuggestCandidatesPayload,
  ): Promise<SuggestCandidatesResponse> {
    return apiClient.post(`/jobs/${jobId}/suggest-candidates/`, payload)
  },
}