// client/services/interviewer.service.ts
// Covers the full interviews domain: processes, live sessions, written assessments,
// and interviewer profiles.
import apiClient from "../lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import {
    InterviewProcess,
    LiveInterview,
    WrittenAssessment,
    AvailabilitySlot,
    RescheduleRequest,
    InterviewerCompany,
    InterviewerCompanyWritePayload,
    AiChatResponse,
} from "@/types/interview.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET    /api/v1/interviews/processes/                        list processes
// GET    /api/v1/interviews/processes/{id}/                   retrieve
// POST   /api/v1/interviews/processes/{id}/select-questions/
// POST   /api/v1/interviews/processes/{id}/schedule-live/
// GET|POST /api/v1/interviews/live/
// GET|PATCH|DELETE /api/v1/interviews/live/{id}/
// POST   /api/v1/interviews/live/{id}/select-slot/            (candidate)
// POST   /api/v1/interviews/live/{id}/reschedule/             (candidate)
// POST   /api/v1/interviews/live/{id}/score/                  (interviewer)
// GET    /api/v1/interviews/live/{id}/reschedule-requests/    (internal)
// GET    /api/v1/interviews/assessments/                      list assessments
// GET    /api/v1/interviews/assessments/{id}/                 retrieve
// POST   /api/v1/interviews/assessments/{id}/submit/          (candidate)
// GET    /api/v1/interviews/interviewer-profiles/             (admin) list
// GET    /api/v1/interviews/interviewer-profiles/{id}/        (admin) retrieve
// GET    /api/v1/interviews/interviewer-profiles/me/          own profile
// PATCH  /api/v1/interviews/interviewer-profiles/me/          update own
// GET    /api/v1/interviews/interviewer-companies/            list (any auth)
// GET    /api/v1/interviews/interviewer-companies/{id}/       retrieve (any auth)
// POST   /api/v1/interviews/interviewer-companies/            create (admin only)
// PATCH  /api/v1/interviews/interviewer-companies/{id}/       update (admin only)
// DELETE /api/v1/interviews/interviewer-companies/{id}/       delete (admin only)
// POST   /api/v1/interviews/ai-chat/                         AI assistant chat (internal staff)

// ── Local types (bridge from backend serializer → frontend) ───────────────────

export interface QuestionBank {
    id: string
    question: string
    question_type: "written" | "verbal" | "both"
    ai_generated: boolean
    selected: boolean
    order: number
    created_at: string
}

export interface WrittenAssessmentAnswer {
    id: string
    question: string     // QuestionBank UUID
    answer: string
    ai_score: number | null
    ai_comment: string
    submitted_at: string
}

export interface InterviewerCompanySummary {
    id: string
    name: string
    location: string
    industry?: string
    logo_url?: string
}

export interface InterviewerProfile {
    id: string
    user: string
    user_email: string
    user_name: string
    department: string
    expertise_areas: string[]
    specialisations: string[]
    years_of_experience: number
    max_interviews_per_week: number
    is_available: boolean
    is_consulting_firm: boolean
    bio: string
    linkedin: string
    company?: InterviewerCompanySummary | null
    total_interviews_conducted: number
    avg_score_given: number
    created_at: string
    updated_at: string
}

export interface InterviewerProfileUpdatePayload {
    department?: string
    expertise_areas?: string[]
    specialisations?: string[]
    years_of_experience?: number
    max_interviews_per_week?: number
    is_available?: boolean
    bio?: string
    linkedin?: string
    /** UUID of an InterviewerCompany to link (admin / self-update) */
    company?: InterviewerCompanySummary | ''
}

export interface ScheduleLivePayload {
    scheduled_at: string       // ISO datetime
    duration_min?: number      // default 60
    meeting_link?: string
    slots: { start_time: string; end_time: string }[]
}

export interface HumanScorePayload {
    score: number    // 0–10
    notes?: string
}

export interface AssessmentSubmitAnswer {
    question: string   // QuestionBank UUID
    answer: string
}

export const interviewerService = {

    // ── Interview processes ───────────────────────────────────────────────────

    async listProcesses(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<InterviewProcess>> {
        return apiClient.get("/interviews/processes/", { params })
    },

    async getProcess(id: string): Promise<InterviewProcess> {
        return apiClient.get(`/interviews/processes/${id}/`)
    },

    /** Interviewer selects which AI-generated questions to use. */
    async selectQuestions(
        processId: string,
        questionIds: string[]
    ): Promise<{ message: string }> {
        return apiClient.post(`/interviews/processes/${processId}/select-questions/`, {
            question_ids: questionIds,
        })
    },

    /** Schedule a live interview session with proposed time slots. */
    async scheduleLiveInterview(
        processId: string,
        payload: ScheduleLivePayload
    ): Promise<LiveInterview> {
        return apiClient.post(`/interviews/processes/${processId}/schedule-live/`, payload)
    },

    // ── Live interviews ───────────────────────────────────────────────────────

    async listLiveInterviews(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<LiveInterview>> {
        return apiClient.get("/interviews/live/", { params })
    },

    async getLiveInterview(id: string): Promise<LiveInterview> {
        return apiClient.get(`/interviews/live/${id}/`)
    },

    async updateLiveInterview(
        id: string,
        data: Partial<LiveInterview>
    ): Promise<LiveInterview> {
        return apiClient.patch(`/interviews/live/${id}/`, data)
    },

    async deleteLiveInterview(id: string): Promise<void> {
        return apiClient.delete(`/interviews/live/${id}/`)
    },

    /** Candidate selects a preferred time slot from the proposed options. */
    async selectSlot(
        interviewId: string,
        slotId: string
    ): Promise<AvailabilitySlot> {
        return apiClient.post(`/interviews/live/${interviewId}/select-slot/`, {
            slot_id: slotId,
        })
    },

    /** Candidate submits a reschedule request with a reason. */
    async requestReschedule(
        interviewId: string,
        reason: string
    ): Promise<RescheduleRequest> {
        return apiClient.post(`/interviews/live/${interviewId}/reschedule/`, { reason })
    },

    /** Interviewer submits their human score (0–10) for a live interview. */
    async submitHumanScore(
        interviewId: string,
        payload: HumanScorePayload
    ): Promise<LiveInterview> {
        return apiClient.post(`/interviews/live/${interviewId}/score/`, payload)
    },

    /** List all reschedule requests for a given live interview (internal). */
    async listRescheduleRequests(interviewId: string): Promise<RescheduleRequest[]> {
        return apiClient.get(`/interviews/live/${interviewId}/reschedule-requests/`)
    },

    /** Recruiter/interviewer approves a reschedule request. */
    async approveRescheduleRequest(
        interviewId: string,
        requestId: string
    ): Promise<RescheduleRequest> {
        return apiClient.patch(
            `/interviews/live/${interviewId}/reschedule-requests/${requestId}/`,
            { status: "approved" }
        )
    },

    /** Recruiter/interviewer rejects a reschedule request. */
    async rejectRescheduleRequest(
        interviewId: string,
        requestId: string
    ): Promise<RescheduleRequest> {
        return apiClient.patch(
            `/interviews/live/${interviewId}/reschedule-requests/${requestId}/`,
            { status: "rejected" }
        )
    },

    // ── Written assessments ───────────────────────────────────────────────────

    async listAssessments(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<WrittenAssessment>> {
        return apiClient.get("/interviews/assessments/", { params })
    },

    async getAssessment(id: string): Promise<WrittenAssessment> {
        return apiClient.get(`/interviews/assessments/${id}/`)
    },

    /** Candidate submits answers for a written assessment. */
    async submitAssessment(
        assessmentId: string,
        answers: AssessmentSubmitAnswer[]
    ): Promise<WrittenAssessment> {
        return apiClient.post(`/interviews/assessments/${assessmentId}/submit/`, { answers })
    },

    // ── Interviewer profiles ──────────────────────────────────────────────────

    async listInterviewerProfiles(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<InterviewerProfile>> {
        return apiClient.get("/interviews/interviewer-profiles/", { params })
    },

    async getInterviewerProfile(id: string): Promise<InterviewerProfile> {
        return apiClient.get(`/interviews/interviewer-profiles/${id}/`)
    },

    /** Interviewer reads their own profile. */
    async getMyInterviewerProfile(): Promise<InterviewerProfile> {
        return apiClient.get("/interviews/interviewer-profiles/me/")
    },

    /** Interviewer updates their own profile. */
    async updateMyInterviewerProfile(
        data: InterviewerProfileUpdatePayload
    ): Promise<InterviewerProfile> {
        return apiClient.patch("/interviews/interviewer-profiles/me/", data)
    },

    // ── Interviewer companies ─────────────────────────────────────────────────
    // Companies are created automatically on interviewer registration.
    // GET is open to any authenticated user; write actions are admin-only.

    /** List all interviewer/consulting companies. */
    async listInterviewerCompanies(
        params?: Record<string, unknown>
    ): Promise<PaginatedResponse<InterviewerCompany>> {
        return apiClient.get("/interviews/interviewer-companies/", { params })
    },

    /** Retrieve a single interviewer company by ID. */
    async getInterviewerCompany(id: string): Promise<InterviewerCompany> {
        return apiClient.get(`/interviews/interviewer-companies/${id}/`)
    },

    /** Admin: create a new consulting company record. */
    async createInterviewerCompany(
        data: InterviewerCompanyWritePayload
    ): Promise<InterviewerCompany> {
        return apiClient.post("/interviews/interviewer-companies/", data)
    },

    /** Admin: partial-update a consulting company record. */
    async updateInterviewerCompany(
        id: string,
        data: Partial<InterviewerCompanyWritePayload>
    ): Promise<InterviewerCompany> {
        return apiClient.patch(`/interviews/interviewer-companies/${id}/`, data)
    },

    /** Admin: permanently delete a consulting company record. */
    async deleteInterviewerCompany(id: string): Promise<void> {
        return apiClient.delete(`/interviews/interviewer-companies/${id}/`)
    },

    // ── AI Interview Assistant ────────────────────────────────────────────────

    /**
     * Send a message to the AI interview assistant.
     * Returns a markdown explanation and an array of generated interview questions.
     *
     * @example
     *   interviewerService.aiChat("Generate 5 behavioral questions for a senior engineer")
     */
    async aiChat(message: string): Promise<AiChatResponse> {
        return apiClient.post<AiChatResponse>("/interviews/ai-chat/", { message })
    },
}
