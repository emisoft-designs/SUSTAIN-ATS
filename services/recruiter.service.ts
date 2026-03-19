// client/services/recruiter.service.ts
import apiClient from "../lib/api-client"
import { PaginatedResponse } from "@/types/common.types"
import { Company, HiringTeam, HiringTeamMember, RecruiterProfile } from "@/types/recruiter.types"

// ─── Route map ────────────────────────────────────────────────────────────────
// GET|POST   /api/v1/recruiters/companies/
// GET|PATCH|DELETE /api/v1/recruiters/companies/{id}/
// GET|POST   /api/v1/recruiters/profiles/
// GET|PATCH|DELETE /api/v1/recruiters/profiles/{id}/
// GET        /api/v1/recruiters/profiles/me/
// PATCH      /api/v1/recruiters/profiles/me/update
// GET|POST   /api/v1/recruiters/teams/
// GET|PATCH|DELETE /api/v1/recruiters/teams/{id}/

export type CompanyPayload = Partial<
    Pick<Company, "name" | "website" | "description" | "industry" | "company_size" | "location" | "logo_url">
>

export type RecruiterProfilePayload = Partial<{
    job_title: string
    department: string
    bio: string
    specializations: string[]
    phone: string
    linkedin: string
    avatar: string
}>

export interface HiringTeamPayload {
    company: string
    name: string
    description?: string
    /** List of RecruiterProfile UUIDs to add as members on create. */
    members?: string[]
}

export interface HiringTeamMemberPayload {
    role?: "lead" | "recruiter" | "viewer"
}

export const recruiterService = {

    // ── Companies ─────────────────────────────────────────────────────────────

    async listCompanies(params?: Record<string, unknown>): Promise<PaginatedResponse<Company>> {
        return apiClient.get("/recruiters/companies/", { params })
    },

    async getCompany(id: string): Promise<Company> {
        return apiClient.get(`/recruiters/companies/${id}/`)
    },

    async createCompany(data: CompanyPayload): Promise<Company> {
        return apiClient.post("/recruiters/companies/", data)
    },

    async updateCompany(id: string, data: CompanyPayload): Promise<Company> {
        return apiClient.patch(`/recruiters/companies/${id}/`, data)
    },

    async deleteCompany(id: string): Promise<void> {
        return apiClient.delete(`/recruiters/companies/${id}/`)
    },

    // ── Recruiter profiles ────────────────────────────────────────────────────

    async listProfiles(params?: Record<string, unknown>): Promise<PaginatedResponse<RecruiterProfile>> {
        return apiClient.get("/recruiters/profiles/", { params })
    },

    async getProfile(id: string): Promise<RecruiterProfile> {
        return apiClient.get(`/recruiters/profiles/${id}/`)
    },

    async createProfile(data: RecruiterProfilePayload): Promise<RecruiterProfile> {
        return apiClient.post("/recruiters/profiles/", data)
    },

    async updateProfile(id: string, data: RecruiterProfilePayload): Promise<RecruiterProfile> {
        return apiClient.patch(`/recruiters/profiles/${id}/`, data)
    },

    async deleteProfile(id: string): Promise<void> {
        return apiClient.delete(`/recruiters/profiles/${id}/`)
    },

    async getMyProfile(): Promise<RecruiterProfile> {
        return apiClient.get("/recruiters/profiles/me/")
    },

    async updateMyProfile(data: RecruiterProfilePayload): Promise<RecruiterProfile> {
        return apiClient.patch("/recruiters/profiles/me/update", data)
    },

    // ── Hiring teams ──────────────────────────────────────────────────────────

    async listTeams(params?: Record<string, unknown>): Promise<PaginatedResponse<HiringTeam>> {
        return apiClient.get("/recruiters/teams/", { params })
    },

    async getTeam(id: string): Promise<HiringTeam> {
        return apiClient.get(`/recruiters/teams/${id}/`)
    },

    async createTeam(data: HiringTeamPayload): Promise<HiringTeam> {
        return apiClient.post("/recruiters/teams/", data)
    },

    async updateTeam(id: string, data: Partial<HiringTeamPayload>): Promise<HiringTeam> {
        return apiClient.patch(`/recruiters/teams/${id}/`, data)
    },

    async deleteTeam(id: string): Promise<void> {
        return apiClient.delete(`/recruiters/teams/${id}/`)
    },

    // ── Team member management ─────────────────────────────────────────────────
    // Backend manages members via full-list replacement on PATCH /teams/{id}/.
    // Pass the complete desired members array (RecruiterProfile UUIDs).

    async setTeamMembers(teamId: string, memberIds: string[]): Promise<HiringTeam> {
        return apiClient.patch(`/recruiters/teams/${teamId}/`, { members: memberIds })
    },
}
