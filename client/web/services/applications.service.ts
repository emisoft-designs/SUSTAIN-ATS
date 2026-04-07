// client/services/applications.service.ts
import apiClient from "@/lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import {
    Application,
    ApplicationFilters,
    ApplicationVideo,
    ApplicationVideoPayload,
    StageAdvancePayload,
    RecruiterDecisionPayload,
} from "@/types/applications.types"
import { CandidateVerification } from "@/types/candidate.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET    /api/v1/applications/                              list
// POST   /api/v1/applications/                              create (candidate)
// GET    /api/v1/applications/{id}/                         retrieve
// PATCH  /api/v1/applications/{id}/                         update
// DELETE /api/v1/applications/{id}/                         delete
// POST   /api/v1/applications/{id}/advance/                 advance pipeline stage (internal)
// GET    /api/v1/applications/{id}/verification/            candidate verification status (internal)
// POST   /api/v1/applications/{id}/recheck-verification/    manual re-check (internal)
// POST   /api/v1/applications/{id}/decide/                  recruiter approve/reject (recruiter/admin)
// POST   /api/v1/applications/{id}/withdraw/                candidate withdraws own application
// ── Application videos (stage-gated: video_intro | assessment) ────────────────
// GET    /api/v1/applications/{id}/videos/                  list submitted videos
// POST   /api/v1/applications/{id}/videos/                  submit a video (candidate only)

export interface ApplicationCreatePayload {
    job: string       // Job UUID
    resume_url?: string
    cover_letter?: string
}

export interface VerificationStatusResponse {
    application_id: string
    is_cleared: boolean
    verification: CandidateVerification | null
}

export interface RecruiterApproval {
    id: string
    application: string
    recruiter: string
    decision: "pending" | "approved" | "rejected" | "shortlisted"
    notes: string
    decided_at: string | null
    created_at: string
}

export interface AdvanceStageResponse {
    status: "ok" | "pending_verification" | "profile_incomplete"
    message: string
    data: Application
}

export const applicationsService = {

    /** List applications. Internal staff see all (filterable); candidates see own. */
    async listApplications(params?: ApplicationFilters): Promise<PaginatedResponse<Application>> {
        return apiClient.get("/applications/", { params })
    },

    async getApplication(id: string): Promise<Application> {
        return apiClient.get(`/applications/${id}/`)
    },

    /** Candidate submits an application for a job. */
    async createApplication(data: ApplicationCreatePayload): Promise<Application> {
        return apiClient.post("/applications/", data)
    },

    async updateApplication(id: string, data: Partial<Application>): Promise<Application> {
        return apiClient.patch(`/applications/${id}/`, data)
    },

    async deleteApplication(id: string): Promise<void> {
        return apiClient.delete(`/applications/${id}/`)
    },

    /**
     * Advance an application to the next pipeline stage (internal staff).
     * Returns HTTP 200 on immediate advance, 202 when a background check is queued.
     */
    async advanceStage(id: string, payload: StageAdvancePayload): Promise<AdvanceStageResponse> {
        return apiClient.post(`/applications/${id}/advance/`, payload)
    },

    /** Get full verification status for the candidate tied to this application (internal). */
    async getVerificationStatus(id: string): Promise<VerificationStatusResponse> {
        return apiClient.get(`/applications/${id}/verification/`)
    },

    /**
     * Manually queue a background re-check for the candidate.
     * Pass force=true to re-run already-verified sub-checks.
     */
    async recheckVerification(id: string, force = false): Promise<Application> {
        return apiClient.post(`/applications/${id}/recheck-verification/`, { force })
    },

    /** Recruiter records an approve/reject/shortlist decision. */
    async recruiterDecision(id: string, payload: RecruiterDecisionPayload): Promise<RecruiterApproval> {
        return apiClient.post(`/applications/${id}/decide/`, payload)
    },

    /** Candidate withdraws their own application. */
    async withdrawApplication(id: string): Promise<{ message: string }> {
        return apiClient.post(`/applications/${id}/withdraw/`)
    },

    // ── Application videos ────────────────────────────────────────────────────

    /** List all videos submitted for this application. */
    async listApplicationVideos(applicationId: string): Promise<ApplicationVideo[]> {
        return apiClient.get(`/applications/${applicationId}/videos/`)
    },

    /**
     * Submit a video for an application.
     * Only accepted at stage 'video_intro' or 'assessment'.
     * The server enforces the stage gate and candidate ownership.
     */
    async submitApplicationVideo(
        applicationId: string,
        data: ApplicationVideoPayload,
    ): Promise<ApplicationVideo> {
        return apiClient.post(`/applications/${applicationId}/videos/`, data)
    },
}
