// ─────────────────────────────────────────────────────────────────────────────
// PATCH: client/services/candidate.service.ts
// Change the updateSkill method signature from:
//   async updateSkill(id: string, data: Partial<CandidateSkillCreatePayload>)
// to:
//   async updateSkill(id: string, data: CandidateSkillUpdatePayload)
// ─────────────────────────────────────────────────────────────────────────────

import apiClient from "@/lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import {
    CandidateProfile,
    CandidateProfileSummary,
    CandidateProfileUpdatePayload,
    CandidateSkill,
    CandidateSkillCreatePayload,
    CandidateSkillUpdatePayload,
    CandidateVerification,
    CandidateVerificationSummary,
    CandidateVideo,
    CandidateVideoPayload,
    CandidateLanguage,
    CandidateLanguagePayload,
    Certification,
    CertificationPayload,
    Education,
    EducationPayload,
    Project,
    ProjectPayload,
    WorkExperience,
    WorkExperiencePayload,
    CandidateFilters,
    VerificationFilters,
    DocumentUploadResponse,
} from "@/types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET    /api/v1/candidates/profiles/                  list
// POST   /api/v1/candidates/profiles/                  create
// GET    /api/v1/candidates/profiles/me/               own profile
// PATCH  /api/v1/candidates/profiles/me/               update own
// GET    /api/v1/candidates/profiles/{id}/             retrieve
// PATCH  /api/v1/candidates/profiles/{id}/             update
// DELETE /api/v1/candidates/profiles/{id}/             delete
// ── Sub-resources (scoped to authenticated candidate automatically) ──────────
// GET|POST /api/v1/candidates/skills/
// GET|PATCH|DELETE /api/v1/candidates/skills/{id}/
// GET|POST /api/v1/candidates/experience/
// GET|PATCH|DELETE /api/v1/candidates/experience/{id}/
// GET|POST /api/v1/candidates/education/
// GET|PATCH|DELETE /api/v1/candidates/education/{id}/
// GET|POST /api/v1/candidates/projects/
// GET|PATCH|DELETE /api/v1/candidates/projects/{id}/
// GET|POST /api/v1/candidates/certifications/
// GET|PATCH|DELETE /api/v1/candidates/certifications/{id}/
// GET|POST /api/v1/candidates/languages/
// GET|PATCH|DELETE /api/v1/candidates/languages/{id}/
// GET|POST /api/v1/candidates/videos/
// GET|PATCH|DELETE /api/v1/candidates/videos/{id}/
// ── Verification ──────────────────────────────────────────────────────────────
// GET  /api/v1/candidates/verifications/               (admin) list
// GET  /api/v1/candidates/verifications/{id}/          (admin) retrieve
// POST /api/v1/candidates/verifications/{id}/recheck/  (admin) queue recheck
// POST /api/v1/candidates/verifications/{id}/override/ (admin) manual override
// GET  /api/v1/candidates/verifications/me/            (candidate) own summary
// POST /api/v1/candidates/verifications/me/request-recheck/ (candidate)

export const candidateService = {

    // ── Profiles ──────────────────────────────────────────────────────────────

    /** List all candidate profiles. Internal staff see all; candidates see own. */
    async listProfiles(params?: CandidateFilters): Promise<PaginatedResponse<CandidateProfileSummary>> {
        return apiClient.get("/candidates/profiles/", { params })
    },

    async getProfile(id: string): Promise<CandidateProfile> {
        return apiClient.get(`/candidates/profiles/${id}/`)
    },

    async createProfile(data: CandidateProfileUpdatePayload): Promise<CandidateProfile> {
        return apiClient.post("/candidates/profiles/", data)
    },

    async updateProfile(id: string, data: CandidateProfileUpdatePayload): Promise<CandidateProfile> {
        return apiClient.patch(`/candidates/profiles/${id}/`, data)
    },

    async deleteProfile(id: string): Promise<void> {
        return apiClient.delete(`/candidates/profiles/${id}/`)
    },

    /** Retrieve the authenticated candidate's own profile (full). */
    async getMyProfile(): Promise<CandidateProfile> {
        return apiClient.get("/candidates/profiles/me/")
    },

    /** Update the authenticated candidate's own profile. */
    async updateMyProfile(data: CandidateProfileUpdatePayload): Promise<CandidateProfile> {
        return apiClient.patch("/candidates/profiles/me/", data)
    },

    // ── Skills ────────────────────────────────────────────────────────────────

    async listSkills(): Promise<CandidateSkill[]> {
        return apiClient.get("/candidates/skills/")
    },

    async createSkill(data: CandidateSkillCreatePayload): Promise<CandidateSkill> {
        return apiClient.post("/candidates/skills/", data)
    },

    //  BEFORE:
    //  async updateSkill(id: string, data: Partial<CandidateSkillCreatePayload>): Promise<CandidateSkill> {
    //      return apiClient.patch(`/candidates/skills/${id}/`, data)
    //  },
    
    //  AFTER:
    async updateSkill(id: string, data: CandidateSkillUpdatePayload): Promise<CandidateSkill> {
        // Only send level and/or years_experience — never skill_id or skill_name.
        // Those are create-only fields; sending them on a PATCH triggers a 400.
        return apiClient.patch(`/candidates/skills/${id}/`, data)
    },

    async deleteSkill(id: string): Promise<void> {
        return apiClient.delete(`/candidates/skills/${id}/`)
    },

    // ── Work Experience ───────────────────────────────────────────────────────

    async listExperiences(): Promise<WorkExperience[]> {
        return apiClient.get("/candidates/experience/")
    },

    async createExperience(data: WorkExperiencePayload): Promise<WorkExperience> {
        return apiClient.post("/candidates/experience/", data)
    },

    async updateExperience(id: string, data: Partial<WorkExperiencePayload>): Promise<WorkExperience> {
        return apiClient.patch(`/candidates/experience/${id}/`, data)
    },

    async deleteExperience(id: string): Promise<void> {
        return apiClient.delete(`/candidates/experience/${id}/`)
    },

    // ── Education ─────────────────────────────────────────────────────────────

    async listEducation(): Promise<Education[]> {
        return apiClient.get("/candidates/education/")
    },

    async createEducation(data: EducationPayload): Promise<Education> {
        return apiClient.post("/candidates/education/", data)
    },

    async updateEducation(id: string, data: Partial<EducationPayload>): Promise<Education> {
        return apiClient.patch(`/candidates/education/${id}/`, data)
    },

    async deleteEducation(id: string): Promise<void> {
        return apiClient.delete(`/candidates/education/${id}/`)
    },

    // ── Projects ──────────────────────────────────────────────────────────────

    async listProjects(): Promise<Project[]> {
        return apiClient.get("/candidates/projects/")
    },

    async createProject(data: ProjectPayload): Promise<Project> {
        return apiClient.post("/candidates/projects/", data)
    },

    async updateProject(id: string, data: Partial<ProjectPayload>): Promise<Project> {
        return apiClient.patch(`/candidates/projects/${id}/`, data)
    },

    async deleteProject(id: string): Promise<void> {
        return apiClient.delete(`/candidates/projects/${id}/`)
    },

    // ── Certifications ────────────────────────────────────────────────────────

    async listCertifications(): Promise<Certification[]> {
        return apiClient.get("/candidates/certifications/")
    },

    async createCertification(data: CertificationPayload): Promise<Certification> {
        return apiClient.post("/candidates/certifications/", data)
    },

    async updateCertification(id: string, data: Partial<CertificationPayload>): Promise<Certification> {
        return apiClient.patch(`/candidates/certifications/${id}/`, data)
    },

    async deleteCertification(id: string): Promise<void> {
        return apiClient.delete(`/candidates/certifications/${id}/`)
    },

    // ── Languages ─────────────────────────────────────────────────────────────

    async listLanguages(): Promise<CandidateLanguage[]> {
        return apiClient.get("/candidates/languages/")
    },

    async createLanguage(data: CandidateLanguagePayload): Promise<CandidateLanguage> {
        return apiClient.post("/candidates/languages/", data)
    },

    async updateLanguage(id: string, data: Partial<CandidateLanguagePayload>): Promise<CandidateLanguage> {
        return apiClient.patch(`/candidates/languages/${id}/`, data)
    },

    async deleteLanguage(id: string): Promise<void> {
        return apiClient.delete(`/candidates/languages/${id}/`)
    },

    // ── Videos ───────────────────────────────────────────────────────────────

    async listVideos(): Promise<CandidateVideo[]> {
        return apiClient.get("/candidates/videos/")
    },

    async uploadVideo(data: CandidateVideoPayload): Promise<CandidateVideo> {
        return apiClient.post("/candidates/videos/", data)
    },

    async deleteVideo(id: string): Promise<void> {
        return apiClient.delete(`/candidates/videos/${id}/`)
    },

    // ── Verification (internal staff) ─────────────────────────────────────────

    async listVerifications(
        params?: VerificationFilters
    ): Promise<PaginatedResponse<CandidateVerification>> {
        return apiClient.get("/candidates/verifications/", { params })
    },

    async getVerification(id: string): Promise<CandidateVerification> {
        return apiClient.get(`/candidates/verifications/${id}/`)
    },

    /** Queue a background re-check for this candidate. Pass force=true to re-run verified checks. */
    async recheckVerification(id: string, force = false): Promise<CandidateVerification> {
        return apiClient.post(`/candidates/verifications/${id}/recheck/`, { force })
    },

    /** Manually override a sub-check result (admin/super_admin only). */
    async overrideVerification(
        id: string,
        payload: {
            sub_check: "education" | "employment"
            status: "verified" | "failed" | "manual_review" | "pending"
            notes?: string
        }
    ): Promise<CandidateVerification> {
        return apiClient.post(`/candidates/verifications/${id}/override/`, payload)
    },

    // ── Verification (candidate self-service) ─────────────────────────────────

    /** Candidate reads their own verification summary + missing fields. */
    async getMyVerification(): Promise<CandidateVerificationSummary> {
        return apiClient.get("/candidates/verifications/me/")
    },

    /** Candidate requests a re-check after updating their profile data. */
    async requestMyRecheck(): Promise<{ message: string }> {
        return apiClient.post("/candidates/verifications/me/request-recheck/")
    },

    // ── Document upload / delete ──────────────────────────────────────────────
    // POST   /api/v1/candidates/documents/{doc_type}/upload/  (multipart/form-data)
    // DELETE /api/v1/candidates/documents/{doc_type}/upload/
    // GET    /api/v1/candidates/documents/generate-cv/

    /**
     * Upload a CV/resume with real-time upload progress.
     * Triggers server-side CV processing pipeline on completion.
     */
    async uploadResume(
        file: File,
        onProgress?: (pct: number) => void,
    ): Promise<DocumentUploadResponse> {
        const form = new FormData()
        form.append('file', file)
        return apiClient.post('/candidates/documents/resume/upload/', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (evt) => {
                if (onProgress && evt.total) {
                    onProgress(Math.round((evt.loaded / evt.total) * 100))
                }
            },
        })
    },

    /**
     * Upload a cover letter with real-time upload progress.
     */
    async uploadCoverLetter(
        file: File,
        onProgress?: (pct: number) => void,
    ): Promise<DocumentUploadResponse> {
        const form = new FormData()
        form.append('file', file)
        return apiClient.post('/candidates/documents/cover-letter/upload/', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
            onUploadProgress: (evt) => {
                if (onProgress && evt.total) {
                    onProgress(Math.round((evt.loaded / evt.total) * 100))
                }
            },
        })
    },

    /** Remove the stored resume URL (and delete from storage). */
    async deleteResume(): Promise<{ message: string }> {
        return apiClient.delete('/candidates/documents/resume/upload/')
    },

    /** Remove the stored cover letter URL (and delete from storage). */
    async deleteCoverLetter(): Promise<{ message: string }> {
        return apiClient.delete('/candidates/documents/cover-letter/upload/')
    },

    /** Retrieve structured profile data ready for CV generation / print. */
    async getGeneratedCVData(): Promise<CandidateProfile> {
        return apiClient.get('/candidates/documents/generate-cv/')
    },

    /**
     * Generate an ATS-optimised professional summary from the candidate's
     * existing profile data using the configured LLM.
     */
    async generateBio(): Promise<{ message: string; data: { bio: string } }> {
        return apiClient.post('/candidates/profiles/me/generate-bio/')
    },
}
