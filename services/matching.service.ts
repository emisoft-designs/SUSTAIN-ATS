// client/services/matching.service.ts
import apiClient from "../lib/api-client"
import { JobMatchScore } from "@/types/matching.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET  /api/v1/matching/scores/                  list (internal: all; candidate: own)
// GET  /api/v1/matching/scores/{id}/             retrieve
// GET  /api/v1/matching/scores/my-jobs/          recommended jobs for candidate
// GET  /api/v1/matching/scores/by-application/   single score by candidate+job IDs
// POST /api/v1/matching/scores/trigger/          manually trigger match (internal)
// POST /api/v1/matching/scores/trigger-llm/      trigger LLM review (internal)

export const matchingService = {

    /** List match scores. Internal staff can filter by job/candidate; candidates see their own. */
    async listScores(
        params?: { job_id?: string; candidate_id?: string }
    ): Promise<JobMatchScore[]> {
        return apiClient.get("/matching/scores/", { params })
    },

    async getScore(id: string): Promise<JobMatchScore> {
        return apiClient.get(`/matching/scores/${id}/`)
    },

    /** Candidate: get AI-recommended jobs ordered by ranking score (top 20). */
    async getMyRecommendedJobs(): Promise<JobMatchScore[]> {
        return apiClient.get("/matching/scores/my-jobs/")
    },

    /**
     * Get the match score for a specific candidate ↔ job pair.
     * Internal staff pass both IDs; candidates only need jobId.
     */
    async getMatchByApplication(
        jobId: string,
        candidateId?: string,
    ): Promise<JobMatchScore> {
        return apiClient.get("/matching/scores/by-application/", {
            params: { job_id: jobId, ...(candidateId ? { candidate_id: candidateId } : {}) },
        })
    },

    /** Internal: manually trigger candidate ↔ job matching computation. */
    async triggerMatch(
        candidateId: string,
        jobId: string
    ): Promise<{ message: string }> {
        return apiClient.post("/matching/scores/trigger/", {
            candidate_id: candidateId,
            job_id: jobId,
        })
    },

    /** Internal: trigger LLM narrative review for the top matches of a job. */
    async triggerLLMReview(jobId: string): Promise<{ message: string }> {
        return apiClient.post("/matching/scores/trigger-llm/", { job_id: jobId })
    },
}
