// client/services/jobs.service.ts
import apiClient from "../lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import { JobPost, JobFilters } from "@/types/jobs.types"
import { JobMatchScore } from "@/types/matching.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET    /api/v1/jobs/                        list (public: active+published only)
// POST   /api/v1/jobs/                        create (recruiter/admin)
// GET    /api/v1/jobs/{id}/                   retrieve
// PUT    /api/v1/jobs/{id}/                   full update (recruiter/admin)
// PATCH  /api/v1/jobs/{id}/                   partial update (recruiter/admin)
// DELETE /api/v1/jobs/{id}/                   delete (recruiter/admin)
// POST   /api/v1/jobs/{id}/publish/           publish (recruiter/admin)
// POST   /api/v1/jobs/{id}/unpublish/         unpublish (recruiter/admin)
// GET    /api/v1/jobs/{id}/pipeline/          pipeline summary (recruiter/admin)
// GET    /api/v1/jobs/{id}/recommended_candidates/ top AI matches (recruiter/admin)
// POST   /api/v1/jobs/{id}/generate_summary/     generate AI summary (recruiter/admin)

export type JobCreatePayload = Pick<
    JobPost,
    | "title" | "description" | "company_name" | "department"
    | "location" | "remote" | "job_type" | "experience_level"
    | "salary_min" | "salary_max" | "currency"
    | "responsibilities" | "requirements" | "benefits"
    | "required_skills" | "deadline"
>

export type JobUpdatePayload = Partial<JobCreatePayload>

export interface PipelineSummary {
    by_stage: Record<string, number>
    total_applications: number
    top_matches: JobMatchScore[]
}

export const jobsService = {

    /** List job posts. Public users see active+published only; recruiters see their own. */
    async listJobs(params?: JobFilters): Promise<PaginatedResponse<JobPost>> {
        return apiClient.get("/jobs/", { params })
    },

    async getJob(id: string): Promise<JobPost> {
        return apiClient.get(`/jobs/${id}/`)
    },

    async createJob(data: JobCreatePayload): Promise<JobPost> {
        return apiClient.post("/jobs/", data)
    },

    async updateJob(id: string, data: JobUpdatePayload): Promise<JobPost> {
        return apiClient.patch(`/jobs/${id}/`, data)
    },

    async replaceJob(id: string, data: JobCreatePayload): Promise<JobPost> {
        return apiClient.put(`/jobs/${id}/`, data)
    },

    async deleteJob(id: string): Promise<void> {
        return apiClient.delete(`/jobs/${id}/`)
    },

    /** Make a job visible to candidates. */
    async publishJob(id: string): Promise<{ message: string }> {
        return apiClient.post(`/jobs/${id}/publish/`)
    },

    /** Hide a job from candidates without deleting it. */
    async unpublishJob(id: string): Promise<{ message: string }> {
        return apiClient.post(`/jobs/${id}/unpublish/`)
    },

    /** Application counts per pipeline stage + top AI-matched candidates for this job. */
    async getJobPipeline(id: string): Promise<PipelineSummary> {
        return apiClient.get(`/jobs/${id}/pipeline/`)
    },

    /** Top AI-matched (reranked + LLM-reviewed) candidates for this job. */
    async getRecommendedCandidates(id: string): Promise<JobMatchScore[]> {
        return apiClient.get(`/jobs/${id}/recommended_candidates/`)
    },

    /** Generate (or regenerate) an AI summary for this job. Returns the updated JobPost. */
    async generateSummary(id: string): Promise<JobPost> {
        return apiClient.post(`/jobs/${id}/generate_summary/`)
    },
}
